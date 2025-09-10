// Core data types for the delivery optimization system

export interface Coordinates {
  lat: number
  lng: number
}

export interface TimeWindow {
  start: string // Format: "HH:MM"
  end: string   // Format: "HH:MM"
}

export interface TireOrder {
  type: 'A' | 'B'
  quantity: number
}

export interface Client {
  id: string
  name: string
  location: string
  coordinates: Coordinates
  demand: TireOrder[]
  deliveryDate: string // Format: "YYYY-MM-DD"
  timeWindow: TimeWindow
}

export interface Truck {
  id: string
  type: 'TS' | 'TL'
  capacity: number // in tons
  avgSpeed: number // km/h
  loadTime: number // in minutes
  targetFillRate: number // percentage
  availability: string[] // dates available
  costPerKm: number // in MAD
}

export interface Warehouse {
  name: string
  location: string
  coordinates: Coordinates
}

export interface DeliveryPlan {
  warehouse: Warehouse
  clients: Client[]
  trucks: Truck[]
  date: string
}

export interface RouteStop {
  type: 'warehouse' | 'client'
  name: string
  coordinates: Coordinates
  delivery?: {
    tires: TireOrder[]
    weight: number
  }
  timeWindow?: TimeWindow
  estimatedArrival?: string
}

export interface OptimizedRoute {
  truckId: string
  truckType: string
  stops: RouteStop[]
  totalDistance: number // km
  totalTime: number // minutes
  totalCost: number // MAD
  efficiency: number // percentage
}

export interface RouteMetrics {
  totalRoutes: number
  totalDistance: number
  totalCost: number
  clientsServed: number
  averageEfficiency: number
}

export interface Message {
  id: string
  text: string
  isUser: boolean
  timestamp: Date
  routeData?: OptimizedRoute[]
}
