#!/usr/bin/env python3
"""
MCP Server for MVP4 Last Mile Delivery Optimization
Provides route optimization and mapping tools via MCP protocol
"""

import asyncio
import json
from typing import Any, Dict, List, Optional
from mcp.server.models import InitializationOptions
from mcp.server import NotificationOptions, Server
from mcp.types import Resource, Tool, TextContent, ImageContent, EmbeddedResource
from mcp.server.stdio import stdio_server
import sys
import os
import httpx
import logging
from geopy.distance import geodesic
from geopy.geocoders import Nominatim

# Add backend directory to path for imports
backend_path = os.path.join(os.path.dirname(__file__), 'backend')
sys.path.insert(0, backend_path)

try:
    from route_optimizer import RouteOptimizer
except ImportError:
    print("Warning: Could not import RouteOptimizer. Ensure backend is set up correctly.")
    RouteOptimizer = None

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

server = Server("mvp4-delivery-optimizer")

# Morocco street routing API endpoints
OSRM_API_BASE = "http://router.project-osrm.org/route/v1/driving"
NOMINATIM_API_BASE = "https://nominatim.openstreetmap.org"

class StreetRouting:
    """Handle real street routing using OSRM and OpenStreetMap data"""
    
    def __init__(self):
        self.geolocator = Nominatim(user_agent="mvp4-delivery-optimizer")
    
    async def get_street_route(self, start_coords: Dict, end_coords: Dict) -> Dict:
        """Get actual street route between two points"""
        try:
            start_lng, start_lat = start_coords['lng'], start_coords['lat']
            end_lng, end_lat = end_coords['lng'], end_coords['lat']
            
            url = f"{OSRM_API_BASE}/{start_lng},{start_lat};{end_lng},{end_lat}"
            params = {
                'overview': 'full',
                'geometries': 'geojson',
                'steps': 'true'
            }
            
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(url, params=params)
                
            if response.status_code == 200:
                data = response.json()
                if data.get('routes'):
                    route = data['routes'][0]
                    return {
                        'distance': route['distance'] / 1000,  # Convert to km
                        'duration': route['duration'] / 60,    # Convert to minutes
                        'geometry': route['geometry'],
                        'steps': route['legs'][0]['steps'] if route.get('legs') else []
                    }
        except Exception as e:
            logger.warning(f"Street routing failed: {e}, falling back to straight-line distance")
        
        # Fallback to straight-line distance
        straight_distance = geodesic(
            (start_coords['lat'], start_coords['lng']),
            (end_coords['lat'], end_coords['lng'])
        ).kilometers
        
        return {
            'distance': straight_distance,
            'duration': straight_distance / 60,  # Assume 60 km/h average speed
            'geometry': {
                'coordinates': [
                    [start_coords['lng'], start_coords['lat']],
                    [end_coords['lng'], end_coords['lat']]
                ],
                'type': 'LineString'
            },
            'steps': []
        }

street_router = StreetRouting()

@server.list_tools()
async def handle_list_tools() -> List[Tool]:
    """List available MCP tools"""
    return [
        Tool(
            name="optimize-delivery-routes",
            description="Optimize delivery routes using Google OR-Tools with real street routing",
            inputSchema={
                "type": "object",
                "properties": {
                    "warehouse": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "coordinates": {
                                "type": "object",
                                "properties": {
                                    "lat": {"type": "number"},
                                    "lng": {"type": "number"}
                                }
                            }
                        }
                    },
                    "clients": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "id": {"type": "string"},
                                "name": {"type": "string"},
                                "coordinates": {
                                    "type": "object",
                                    "properties": {
                                        "lat": {"type": "number"},
                                        "lng": {"type": "number"}
                                    }
                                },
                                "delivery": {
                                    "type": "object",
                                    "properties": {
                                        "tires": {
                                            "type": "array",
                                            "items": {
                                                "type": "object",
                                                "properties": {
                                                    "type": {"type": "string"},
                                                    "quantity": {"type": "number"}
                                                }
                                            }
                                        },
                                        "weight": {"type": "number"},
                                        "priority": {"type": "string"}
                                    }
                                },
                                "timeWindow": {
                                    "type": "object",
                                    "properties": {
                                        "start": {"type": "string"},
                                        "end": {"type": "string"}
                                    }
                                }
                            }
                        }
                    },
                    "trucks": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "id": {"type": "string"},
                                "capacity": {"type": "number"},
                                "costPerKm": {"type": "number"},
                                "availability": {"type": "number"}
                            }
                        }
                    }
                },
                "required": ["warehouse", "clients", "trucks"]
            }
        ),
        Tool(
            name="get-street-route",
            description="Get real street routing between two coordinates using OpenStreetMap",
            inputSchema={
                "type": "object",
                "properties": {
                    "start": {
                        "type": "object",
                        "properties": {
                            "lat": {"type": "number"},
                            "lng": {"type": "number"}
                        }
                    },
                    "end": {
                        "type": "object",
                        "properties": {
                            "lat": {"type": "number"},
                            "lng": {"type": "number"}
                        }
                    }
                },
                "required": ["start", "end"]
            }
        ),
        Tool(
            name="generate-route-metrics",
            description="Generate comprehensive metrics for delivery routes",
            inputSchema={
                "type": "object",
                "properties": {
                    "routes": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "truckId": {"type": "string"},
                                "stops": {"type": "array"},
                                "totalDistance": {"type": "number"},
                                "totalTime": {"type": "number"},
                                "totalCost": {"type": "number"}
                            }
                        }
                    }
                },
                "required": ["routes"]
            }
        )
    ]

@server.call_tool()
async def handle_call_tool(name: str, arguments: Dict[str, Any] | None) -> List[TextContent]:
    """Handle tool calls"""
    
    if name == "optimize-delivery-routes":
        try:
            if not arguments:
                return [TextContent(type="text", text="Error: No arguments provided")]
            
            # Extract data from arguments
            warehouse = arguments.get("warehouse")
            clients = arguments.get("clients", [])
            trucks = arguments.get("trucks", [])
            
            if not warehouse or not clients or not trucks:
                return [TextContent(
                    type="text", 
                    text="Error: Missing required data - warehouse, clients, or trucks"
                )]
            
            # Initialize optimizer
            if RouteOptimizer is None:
                return [TextContent(type="text", text="Error: Route optimizer not available")]
            
            optimizer = RouteOptimizer()
            
            # Build distance matrix using street routing
            locations = [warehouse["coordinates"]] + [client["coordinates"] for client in clients]
            distance_matrix = []
            
            logger.info(f"Building distance matrix for {len(locations)} locations using street routing...")
            
            for i, start_loc in enumerate(locations):
                row = []
                for j, end_loc in enumerate(locations):
                    if i == j:
                        row.append(0)
                    else:
                        route_data = await street_router.get_street_route(start_loc, end_loc)
                        row.append(route_data['distance'])
                distance_matrix.append(row)
            
            # Prepare data for OR-Tools
            data = {
                'distance_matrix': distance_matrix,
                'demands': [0] + [client["delivery"]["weight"] for client in clients],  # Warehouse has 0 demand
                'vehicle_capacities': [truck["capacity"] for truck in trucks],
                'num_vehicles': len(trucks),
                'depot': 0  # Warehouse is at index 0
            }
            
            # Solve the routing problem
            solution = optimizer.solve_vrp(data)
            
            if not solution:
                return [TextContent(type="text", text="Error: No solution found for the routing problem")]
            
            # Format the solution
            routes = []
            total_distance = 0
            total_cost = 0
            
            for vehicle_id in range(len(trucks)):
                if vehicle_id < len(solution['routes']):
                    route_indices = solution['routes'][vehicle_id]
                    
                    if len(route_indices) > 2:  # More than just depot start and end
                        # Convert indices to actual stops (skip depot at start and end)
                        stops = []
                        route_distance = 0
                        
                        for i in range(len(route_indices) - 1):
                            current_idx = route_indices[i]
                            next_idx = route_indices[i + 1]
                            
                            if current_idx > 0:  # Not depot
                                client = clients[current_idx - 1]  # -1 because depot is at index 0
                                stops.append({
                                    "clientId": client["id"],
                                    "clientName": client["name"],
                                    "coordinates": client["coordinates"],
                                    "delivery": client["delivery"],
                                    "timeWindow": client["timeWindow"],
                                    "arrivalTime": "09:00",  # Simplified - would need proper time calculation
                                    "serviceTime": 30  # 30 minutes service time
                                })
                            
                            # Add distance for this segment
                            route_distance += distance_matrix[current_idx][next_idx]
                        
                        truck = trucks[vehicle_id]
                        route_cost = route_distance * truck["costPerKm"]
                        
                        routes.append({
                            "truckId": truck["id"],
                            "truckType": "TS",
                            "stops": stops,
                            "totalDistance": round(route_distance, 2),
                            "totalTime": round(route_distance / 60 * 60, 1),  # Assume 60km/h average
                            "totalCost": round(route_cost, 2),
                            "efficiency": min(100, round((len(stops) / max(1, len(clients))) * 100, 1))
                        })
                        
                        total_distance += route_distance
                        total_cost += route_cost
            
            # Prepare summary
            summary = {
                "totalDistance": round(total_distance, 2),
                "totalCost": round(total_cost, 2),
                "clientsServed": sum(len(route["stops"]) for route in routes),
                "trucksUsed": len(routes),
                "efficiency": round((sum(len(route["stops"]) for route in routes) / len(clients)) * 100, 1) if clients else 0
            }
            
            result = {
                "routes": routes,
                "summary": summary,
                "optimization_used": "Google OR-Tools with OSRM street routing",
                "status": "success"
            }
            
            return [TextContent(type="text", text=json.dumps(result, indent=2))]
            
        except Exception as e:
            logger.error(f"Error in optimize-delivery-routes: {e}")
            return [TextContent(type="text", text=f"Error: {str(e)}")]
    
    elif name == "get-street-route":
        try:
            if not arguments:
                return [TextContent(type="text", text="Error: No arguments provided")]
            
            start = arguments.get("start")
            end = arguments.get("end")
            
            if not start or not end:
                return [TextContent(type="text", text="Error: Missing start or end coordinates")]
            
            route_data = await street_router.get_street_route(start, end)
            
            return [TextContent(type="text", text=json.dumps(route_data, indent=2))]
            
        except Exception as e:
            logger.error(f"Error in get-street-route: {e}")
            return [TextContent(type="text", text=f"Error: {str(e)}")]
    
    elif name == "generate-route-metrics":
        try:
            if not arguments:
                return [TextContent(type="text", text="Error: No arguments provided")]
            
            routes = arguments.get("routes", [])
            
            metrics = {
                "total_routes": len(routes),
                "total_stops": sum(len(route.get("stops", [])) for route in routes),
                "total_distance": sum(route.get("totalDistance", 0) for route in routes),
                "total_cost": sum(route.get("totalCost", 0) for route in routes),
                "average_efficiency": sum(route.get("efficiency", 0) for route in routes) / len(routes) if routes else 0,
                "trucks_utilized": len([r for r in routes if len(r.get("stops", [])) > 0])
            }
            
            return [TextContent(type="text", text=json.dumps(metrics, indent=2))]
            
        except Exception as e:
            logger.error(f"Error in generate-route-metrics: {e}")
            return [TextContent(type="text", text=f"Error: {str(e)}")]
    
    else:
        return [TextContent(type="text", text=f"Error: Unknown tool '{name}'")]

async def main():
    """Main server entry point"""
    logger.info("Starting MVP4 MCP Server for Last Mile Delivery Optimization...")
    
    async with stdio_server() as (read_stream, write_stream):
        await server.run(
            read_stream,
            write_stream,
            InitializationOptions(
                server_name="mvp4-delivery-optimizer",
                server_version="1.0.0",
                capabilities=server.get_capabilities(
                    notification_options=NotificationOptions(),
                    experimental_capabilities={},
                ),
            ),
        )

if __name__ == "__main__":
    asyncio.run(main())
