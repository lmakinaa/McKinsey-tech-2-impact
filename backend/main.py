"""
FastAPI server for route optimization service
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import uvicorn
from route_optimizer import optimize_delivery_routes, calculate_route_metrics, health_check

app = FastAPI(
    title="MVP4 Route Optimization Service",
    description="Route optimization service using Google OR-Tools for tire delivery",
    version="1.0.0"
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic models for request/response validation
class Coordinates(BaseModel):
    lat: float
    lng: float


class TireOrder(BaseModel):
    type: str
    quantity: int


class Delivery(BaseModel):
    tires: List[TireOrder]
    weight: float
    priority: Optional[str] = "medium"


class TimeWindow(BaseModel):
    start: str
    end: str


class Client(BaseModel):
    id: str
    name: str
    coordinates: Coordinates
    delivery: Delivery
    timeWindow: TimeWindow


class Truck(BaseModel):
    id: str
    capacity: float
    costPerKm: float
    availability: float


class Warehouse(BaseModel):
    name: str
    coordinates: Coordinates


class OptimizationRequest(BaseModel):
    warehouse: Warehouse
    clients: List[Client]
    trucks: List[Truck]


class RouteStop(BaseModel):
    type: str
    name: str
    coordinates: Coordinates
    delivery: Optional[Delivery] = None
    timeWindow: Optional[TimeWindow] = None
    estimatedArrival: Optional[str] = None


class OptimizedRoute(BaseModel):
    truckId: str
    stops: List[RouteStop]
    totalDistance: float
    totalTime: float
    totalCost: float


class OptimizationResponse(BaseModel):
    routes: List[Dict[str, Any]]
    summary: Dict[str, Any]


@app.get("/")
async def root():
    """Root endpoint"""
    return {"message": "MVP4 Route Optimization Service", "status": "running"}


@app.get("/health")
async def health():
    """Health check endpoint"""
    return health_check()


@app.post("/api/optimize-routes", response_model=OptimizationResponse)
async def optimize_routes(request: OptimizationRequest):
    """
    Optimize delivery routes using Google OR-Tools
    """
    try:
        # Convert Pydantic models to dictionaries
        warehouse_dict = request.warehouse.dict()
        clients_dict = [client.dict() for client in request.clients]
        trucks_dict = [truck.dict() for truck in request.trucks]
        
        # Call the optimization function
        result = optimize_delivery_routes(warehouse_dict, clients_dict, trucks_dict)
        
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        
        return result
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Optimization failed: {str(e)}")


@app.post("/api/calculate-metrics")
async def calculate_metrics(routes: List[Dict[str, Any]]):
    """
    Calculate metrics for existing routes
    """
    try:
        result = calculate_route_metrics(routes)
        
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        
        return result
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metrics calculation failed: {str(e)}")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
