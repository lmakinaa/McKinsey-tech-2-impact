import { DeliveryPlan, OptimizedRoute, RouteStop } from '../types'

export interface OptimizationResult {
  routes: OptimizedRoute[]
  summary: {
    totalDistance: number
    totalCost: number
    totalTime: number
    efficiency: number
  }
}

export const optimizeRoutes = async (deliveryPlan: DeliveryPlan): Promise<OptimizationResult> => {
  try {
    // Prepare data for the route optimization service
    const optimizationRequest = {
      warehouse: {
        name: deliveryPlan.warehouse.name,
        coordinates: {
          lat: deliveryPlan.warehouse.coordinates.lat,
          lng: deliveryPlan.warehouse.coordinates.lng
        }
      },
      clients: deliveryPlan.clients.map(client => ({
        id: client.id,
        name: client.name,
        coordinates: {
          lat: client.coordinates.lat,
          lng: client.coordinates.lng
        },
        delivery: {
          tires: client.demand,
          weight: client.demand.reduce((total, tire) => {
            // Assume Type A = 30kg, Type B = 50kg
            const weight = tire.type === 'A' ? 30 : 50
            return total + (tire.quantity * weight)
          }, 0) / 1000, // Convert to tons
          priority: 'medium'
        },
        timeWindow: {
          start: client.timeWindow.start,
          end: client.timeWindow.end
        }
      })),
      trucks: deliveryPlan.trucks.map(truck => ({
        id: truck.id,
        capacity: truck.capacity,
        costPerKm: truck.costPerKm,
        availability: 1.0
      }))
    }

    // Call the route optimization API
    const response = await fetch('/api/optimize-routes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(optimizationRequest)
    })

    if (!response.ok) {
      throw new Error(`Route optimization failed: ${response.status}`)
    }

    const result = await response.json()
    
    if (result.error) {
      throw new Error(result.error)
    }

    // Transform the result to match our frontend types
    const optimizedRoutes: OptimizedRoute[] = result.routes.map((route: any) => ({
      truckId: route.truckId,
      truckType: deliveryPlan.trucks.find(t => t.id === route.truckId)?.type || 'TS',
      stops: route.stops.map((stop: any) => ({
        type: stop.type,
        name: stop.name,
        coordinates: stop.coordinates,
        delivery: stop.delivery,
        timeWindow: stop.timeWindow,
        estimatedArrival: stop.estimatedArrival
      })),
      totalDistance: route.totalDistance,
      totalTime: route.totalTime,
      totalCost: route.totalCost,
      efficiency: 100 - (route.totalDistance / result.summary.clientsServed * 0.1)
    }))

    return {
      routes: optimizedRoutes,
      summary: {
        totalDistance: result.summary.totalDistance,
        totalCost: result.summary.totalCost,
        totalTime: result.summary.totalTime || result.summary.totalRoutes * 240, // Fallback calculation
        efficiency: result.summary.efficiency
      }
    }

  } catch (error) {
    console.error('Route optimization error:', error)
    
    // Fallback to simple route assignment if optimization fails
    return generateFallbackRoutes(deliveryPlan)
  }
}

const generateFallbackRoutes = (deliveryPlan: DeliveryPlan): OptimizationResult => {
  const routes: OptimizedRoute[] = []
  const clientsPerTruck = Math.ceil(deliveryPlan.clients.length / deliveryPlan.trucks.length)
  
  deliveryPlan.trucks.forEach((truck, truckIndex) => {
    const assignedClients = deliveryPlan.clients.slice(
      truckIndex * clientsPerTruck,
      (truckIndex + 1) * clientsPerTruck
    )

    if (assignedClients.length === 0) return

    const stops: RouteStop[] = []
    
    // Start at warehouse
    stops.push({
      type: 'warehouse',
      name: deliveryPlan.warehouse.name,
      coordinates: deliveryPlan.warehouse.coordinates,
      estimatedArrival: '08:00'
    })

    // Add client stops
    assignedClients.forEach((client, index) => {
      stops.push({
        type: 'client',
        name: client.name,
        coordinates: client.coordinates,
        delivery: {
          tires: client.demand,
          weight: client.demand.reduce((total, tire) => {
            const weight = tire.type === 'A' ? 30 : 50
            return total + (tire.quantity * weight)
          }, 0)
        },
        timeWindow: client.timeWindow,
        estimatedArrival: `${9 + index * 2}:00`
      })
    })

    // Return to warehouse
    stops.push({
      type: 'warehouse',
      name: deliveryPlan.warehouse.name,
      coordinates: deliveryPlan.warehouse.coordinates,
      estimatedArrival: `${17}:00`
    })

    // Calculate basic metrics
    const totalDistance = stops.length * 25 // Rough estimation
    const totalTime = stops.length * 60 // Rough estimation in minutes
    const totalCost = totalDistance * truck.costPerKm

    routes.push({
      truckId: truck.id,
      truckType: truck.type,
      stops,
      totalDistance,
      totalTime,
      totalCost,
      efficiency: 75
    })
  })

  const summary = routes.reduce((acc, route) => ({
    totalDistance: acc.totalDistance + route.totalDistance,
    totalCost: acc.totalCost + route.totalCost,
    totalTime: acc.totalTime + route.totalTime,
    efficiency: acc.efficiency + route.efficiency
  }), { totalDistance: 0, totalCost: 0, totalTime: 0, efficiency: 0 })

  summary.efficiency = summary.efficiency / routes.length

  return { routes, summary }
}
