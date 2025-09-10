"""
Route Optimization Service using Google OR-Tools with OpenStreetMap routing
Optimizes delivery routes for tire distribution in Morocco using real street data
"""

import json
import math
import asyncio
import aiohttp
import requests
from typing import List, Dict, Any, Optional
from dataclasses import dataclass
from geopy.distance import geodesic
from ortools.constraint_solver import routing_enums_pb2
from ortools.constraint_solver import pywrapcp
import logging

logger = logging.getLogger(__name__)


@dataclass
class Coordinates:
    lat: float
    lng: float


@dataclass
class Delivery:
    tires: List[Dict[str, Any]]
    weight: float  # in tons
    priority: str = "medium"


@dataclass
class TimeWindow:
    start: str
    end: str


@dataclass
class Client:
    id: str
    name: str
    coordinates: Coordinates
    delivery: Delivery
    time_window: TimeWindow


@dataclass
class Truck:
    id: str
    capacity: float  # in tons
    cost_per_km: float
    availability: float


@dataclass
class Warehouse:
    name: str
    coordinates: Coordinates


def calculate_distance(coord1: Coordinates, coord2: Coordinates) -> float:
    """Calculate distance between two coordinates using geodesic distance in km"""
    return geodesic((coord1.lat, coord1.lng), (coord2.lat, coord2.lng)).kilometers


def get_street_distance(coord1: Coordinates, coord2: Coordinates) -> Optional[float]:
    """Get real street distance using OSRM API"""
    try:
        url = f"http://router.project-osrm.org/route/v1/driving/{coord1.lng},{coord1.lat};{coord2.lng},{coord2.lat}"
        params = {'overview': 'false', 'alternatives': 'false', 'steps': 'false'}
        
        response = requests.get(url, params=params, timeout=5)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('routes'):
                # Return distance in kilometers
                return data['routes'][0]['distance'] / 1000.0
    except Exception as e:
        logger.warning(f"OSRM API call failed: {e}")
    
    return None


def create_distance_matrix(warehouse: Coordinates, clients: List[Client]) -> List[List[int]]:
    """Create distance matrix for OR-Tools (in meters) using real street routing where possible"""
    locations = [warehouse] + [client.coordinates for client in clients]
    
    matrix = []
    street_routing_failures = 0
    
    logger.info(f"Building distance matrix for {len(locations)} locations with street routing...")
    
    for i, from_coord in enumerate(locations):
        row = []
        for j, to_coord in enumerate(locations):
            if i == j:
                distance = 0
            else:
                # Try street routing first
                street_distance = get_street_distance(from_coord, to_coord)
                
                if street_distance is not None:
                    distance = int(street_distance * 1000)  # Convert to meters
                    logger.debug(f"Street distance {i}->{j}: {street_distance:.2f} km")
                else:
                    # Fallback to geodesic distance
                    geodesic_distance = calculate_distance(from_coord, to_coord)
                    distance = int(geodesic_distance * 1000)
                    street_routing_failures += 1
                    logger.debug(f"Geodesic fallback {i}->{j}: {geodesic_distance:.2f} km")
            
            row.append(distance)
        matrix.append(row)
    
    if street_routing_failures > 0:
        logger.warning(f"Street routing failed for {street_routing_failures} route segments, used geodesic fallback")
    else:
        logger.info("Successfully used street routing for all route segments")
    
    return matrix


def optimize_delivery_routes(
    warehouse: Dict[str, Any],
    clients: List[Dict[str, Any]],
    trucks: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """
    Main route optimization function using Google OR-Tools
    """
    try:
        # Parse input data
        warehouse_obj = Warehouse(
            name=warehouse["name"],
            coordinates=Coordinates(
                lat=warehouse["coordinates"]["lat"],
                lng=warehouse["coordinates"]["lng"]
            )
        )
        
        client_objects = []
        for client_data in clients:
            client = Client(
                id=client_data["id"],
                name=client_data["name"],
                coordinates=Coordinates(
                    lat=client_data["coordinates"]["lat"],
                    lng=client_data["coordinates"]["lng"]
                ),
                delivery=Delivery(
                    tires=client_data["delivery"]["tires"],
                    weight=client_data["delivery"]["weight"],
                    priority=client_data["delivery"].get("priority", "medium")
                ),
                time_window=TimeWindow(
                    start=client_data["timeWindow"]["start"],
                    end=client_data["timeWindow"]["end"]
                )
            )
            client_objects.append(client)
        
        truck_objects = []
        for truck_data in trucks:
            truck = Truck(
                id=truck_data["id"],
                capacity=truck_data["capacity"],
                cost_per_km=truck_data["costPerKm"],
                availability=truck_data["availability"]
            )
            truck_objects.append(truck)
        
        # Create distance matrix
        distance_matrix = create_distance_matrix(warehouse_obj.coordinates, client_objects)
        
        # Create routing model
        manager = pywrapcp.RoutingIndexManager(
            len(distance_matrix), len(truck_objects), 0
        )
        routing = pywrapcp.RoutingModel(manager)
        
        # Distance callback
        def distance_callback(from_index, to_index):
            from_node = manager.IndexToNode(from_index)
            to_node = manager.IndexToNode(to_index)
            return distance_matrix[from_node][to_node]
        
        transit_callback_index = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)
        
        # Capacity constraint
        def demand_callback(from_index):
            from_node = manager.IndexToNode(from_index)
            if from_node == 0:  # Warehouse
                return 0
            else:
                client = client_objects[from_node - 1]
                return int(client.delivery.weight * 1000)  # Convert to kg for precision
        
        demand_callback_index = routing.RegisterUnaryTransitCallback(demand_callback)
        
        # Add capacity dimension
        routing.AddDimensionWithVehicleCapacity(
            demand_callback_index,
            0,  # null capacity slack
            [int(truck.capacity * 1000) for truck in truck_objects],  # vehicle capacities in kg
            True,  # start cumul to zero
            'Capacity'
        )
        
        # Set search parameters
        search_parameters = pywrapcp.DefaultRoutingSearchParameters()
        search_parameters.first_solution_strategy = (
            routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
        )
        search_parameters.local_search_metaheuristic = (
            routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
        )
        search_parameters.time_limit.seconds = 30
        
        # Solve
        solution = routing.SolveWithParameters(search_parameters)
        
        if not solution:
            return {"error": "No solution found"}
        
        # Extract solution
        routes = []
        total_distance = 0
        total_cost = 0
        
        for vehicle_id in range(len(truck_objects)):
            route = {
                "truckId": truck_objects[vehicle_id].id,
                "stops": [],
                "totalDistance": 0,
                "totalTime": 0,
                "totalCost": 0
            }
            
            index = routing.Start(vehicle_id)
            route_distance = 0
            
            while not routing.IsEnd(index):
                node_index = manager.IndexToNode(index)
                
                # Create stop
                if node_index == 0:  # Warehouse
                    stop = {
                        "type": "warehouse",
                        "name": warehouse_obj.name,
                        "coordinates": {
                            "lat": warehouse_obj.coordinates.lat,
                            "lng": warehouse_obj.coordinates.lng
                        },
                        "delivery": None,
                        "timeWindow": None,
                        "estimatedArrival": "08:00"
                    }
                else:  # Client
                    client = client_objects[node_index - 1]
                    stop = {
                        "type": "client",
                        "name": client.name,
                        "coordinates": {
                            "lat": client.coordinates.lat,
                            "lng": client.coordinates.lng
                        },
                        "delivery": {
                            "tires": client.delivery.tires,
                            "weight": client.delivery.weight * 1000  # Convert back to kg
                        },
                        "timeWindow": {
                            "start": client.time_window.start,
                            "end": client.time_window.end
                        },
                        "estimatedArrival": "09:00"  # Simplified
                    }
                
                route["stops"].append(stop)
                
                # Move to next stop
                previous_index = index
                index = solution.Value(routing.NextVar(index))
                
                if not routing.IsEnd(index):
                    route_distance += distance_matrix[manager.IndexToNode(previous_index)][manager.IndexToNode(index)]
            
            # Add final return to warehouse
            if len(route["stops"]) > 1:  # Only if there were client visits
                route["stops"].append({
                    "type": "warehouse",
                    "name": warehouse_obj.name,
                    "coordinates": {
                        "lat": warehouse_obj.coordinates.lat,
                        "lng": warehouse_obj.coordinates.lng
                    },
                    "delivery": None,
                    "timeWindow": None,
                    "estimatedArrival": "17:00"
                })
                
                # Add distance back to warehouse
                if len(route["stops"]) > 2:
                    last_client_index = len([s for s in route["stops"] if s["type"] == "client"])
                    route_distance += distance_matrix[last_client_index][0]
            
            route["totalDistance"] = round(route_distance / 1000, 2)  # Convert back to km
            route["totalCost"] = round(route["totalDistance"] * truck_objects[vehicle_id].cost_per_km, 2)
            route["totalTime"] = round(route["totalDistance"] * 2, 1)  # Simplified: 2 minutes per km
            
            if route["totalDistance"] > 0:  # Only add routes with actual deliveries
                routes.append(route)
                total_distance += route["totalDistance"]
                total_cost += route["totalCost"]
        
        return {
            "routes": routes,
            "summary": {
                "totalRoutes": len(routes),
                "totalDistance": round(total_distance, 2),
                "totalCost": round(total_cost, 2),
                "totalTime": round(sum(route["totalTime"] for route in routes), 1),
                "clientsServed": len(client_objects),
                "efficiency": round(100 - (total_distance / len(client_objects) * 0.1), 1)
            }
        }
        
    except Exception as e:
        return {"error": f"Route optimization failed: {str(e)}"}


def calculate_route_metrics(routes: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Calculate comprehensive metrics for delivery routes"""
    try:
        total_distance = sum(route.get("totalDistance", 0) for route in routes)
        total_cost = sum(route.get("totalCost", 0) for route in routes)
        total_time = sum(route.get("totalTime", 0) for route in routes)
        
        clients_served = 0
        for route in routes:
            clients_served += len([stop for stop in route.get("stops", []) if stop.get("type") == "client"])
        
        avg_distance_per_route = total_distance / len(routes) if routes else 0
        avg_cost_per_route = total_cost / len(routes) if routes else 0
        avg_time_per_route = total_time / len(routes) if routes else 0
        cost_per_client = total_cost / clients_served if clients_served > 0 else 0
        efficiency = min(100, max(0, 100 - (avg_distance_per_route / 10)))
        
        return {
            "totalDistance": round(total_distance, 2),
            "totalCost": round(total_cost, 2),
            "totalTime": round(total_time, 2),
            "clientsServed": clients_served,
            "routesCount": len(routes),
            "averageDistancePerRoute": round(avg_distance_per_route, 2),
            "averageCostPerRoute": round(avg_cost_per_route, 2),
            "averageTimePerRoute": round(avg_time_per_route, 2),
            "costPerClient": round(cost_per_client, 2),
            "efficiency": round(efficiency, 1)
        }
        
    except Exception as e:
        return {"error": f"Metrics calculation failed: {str(e)}"}


def health_check() -> Dict[str, Any]:
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "Route Optimization Service",
        "version": "1.0.0",
        "tools_available": [
            "optimize_delivery_routes",
            "calculate_route_metrics",
            "health_check"
        ]
    }
