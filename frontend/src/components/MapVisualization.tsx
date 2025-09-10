import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { OptimizedRoute } from '../types'
import 'leaflet/dist/leaflet.css'

interface MapVisualizationProps {
  routes: OptimizedRoute[]
}

const MapVisualization = ({ routes }: MapVisualizationProps) => {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<L.Map | null>(null)

  const routeColors = ['#3388ff', '#ff3333', '#33ff33', '#ff33ff', '#ffff33', '#ff8800']

  useEffect(() => {
    if (!mapRef.current || routes.length === 0) return

    // Initialize map if not exists
    if (!mapInstance.current) {
      mapInstance.current = L.map(mapRef.current).setView([33.5898, -7.6039], 10)
      
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapInstance.current)
    }

    const map = mapInstance.current

    // Clear existing layers
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.Polyline) {
        map.removeLayer(layer)
      }
    })

    const bounds = L.latLngBounds([])

    // Add routes to map
    routes.forEach((route, routeIndex) => {
      const color = routeColors[routeIndex % routeColors.length]
      
      // Create route polyline
      const routeCoordinates = route.stops.map(stop => [stop.coordinates.lat, stop.coordinates.lng] as [number, number])
      const polyline = L.polyline(routeCoordinates, {
        color: color,
        weight: 4,
        opacity: 0.8
      }).addTo(map)

      // Add markers for each stop
      route.stops.forEach((stop, stopIndex) => {
        const isWarehouse = stop.type === 'warehouse'
        
        const icon = L.divIcon({
          html: `<div style="
            background-color: ${isWarehouse ? '#ff6b6b' : color}; 
            width: 30px; 
            height: 30px; 
            border-radius: 50%; 
            border: 3px solid white; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            color: white; 
            font-weight: bold; 
            font-size: 12px;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
          ">${isWarehouse ? '🏭' : stopIndex}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        })

        const marker = L.marker([stop.coordinates.lat, stop.coordinates.lng], { icon })
          .addTo(map)

        // Create popup content
        let popupContent = `<div style="min-width: 200px;">
          <h4 style="margin: 0 0 8px 0; color: #333;">${stop.name}</h4>
          <p style="margin: 2px 0; font-size: 13px;"><strong>Type:</strong> ${stop.type}</p>
          <p style="margin: 2px 0; font-size: 13px;"><strong>Route:</strong> ${route.truckId}</p>`

        if (stop.delivery) {
          popupContent += `
          <p style="margin: 2px 0; font-size: 13px;"><strong>Delivery:</strong></p>
          <ul style="margin: 2px 0 2px 16px; font-size: 12px;">
            ${stop.delivery.tires.map(tire => `<li>${tire.quantity}x Type ${tire.type}</li>`).join('')}
          </ul>
          <p style="margin: 2px 0; font-size: 13px;"><strong>Weight:</strong> ${stop.delivery.weight}kg</p>`
        }

        if (stop.timeWindow) {
          popupContent += `<p style="margin: 2px 0; font-size: 13px;"><strong>Time Window:</strong> ${stop.timeWindow.start} - ${stop.timeWindow.end}</p>`
        }

        if (stop.estimatedArrival) {
          popupContent += `<p style="margin: 2px 0; font-size: 13px;"><strong>ETA:</strong> ${stop.estimatedArrival}</p>`
        }

        popupContent += `</div>`

        marker.bindPopup(popupContent)
        bounds.extend([stop.coordinates.lat, stop.coordinates.lng])
      })
    })

    // Fit map to show all routes
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [20, 20] })
    }

  }, [routes])

  useEffect(() => {
    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [])

  const totalMetrics = routes.reduce((acc, route) => ({
    distance: acc.distance + route.totalDistance,
    cost: acc.cost + route.totalCost,
    time: acc.time + route.totalTime
  }), { distance: 0, cost: 0, time: 0 })

  return (
    <div className="component-container">
      <div className="component-header">
        <h2>🗺️ Route Visualization</h2>
        <p>Interactive map showing optimized delivery routes</p>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <div className="route-metrics">
          <div className="metric">
            <div className="metric-value">{routes.length}</div>
            <div className="metric-label">Routes</div>
          </div>
          <div className="metric">
            <div className="metric-value">{totalMetrics.distance.toFixed(1)}</div>
            <div className="metric-label">km Total</div>
          </div>
          <div className="metric">
            <div className="metric-value">{totalMetrics.cost.toFixed(0)}</div>
            <div className="metric-label">MAD Cost</div>
          </div>
          <div className="metric">
            <div className="metric-value">{Math.round(totalMetrics.time / 60)}</div>
            <div className="metric-label">Hours</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', height: '600px', gap: '1rem' }}>
        {/* Map */}
        <div style={{ flex: 2, borderRadius: '8px', overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
          <div ref={mapRef} style={{ height: '100%', width: '100%' }} />
        </div>

        {/* Route Legend */}
        <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '8px', padding: '1rem', overflowY: 'auto' }}>
          <h3 style={{ margin: '0 0 1rem 0', color: '#333' }}>Route Legend</h3>
          {routes.map((route, index) => (
            <div key={route.truckId} style={{ marginBottom: '1rem' }}>
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                marginBottom: '0.5rem',
                padding: '0.5rem',
                background: 'white',
                borderRadius: '4px',
                border: `3px solid ${routeColors[index % routeColors.length]}`
              }}>
                <div style={{ 
                  width: '20px', 
                  height: '20px', 
                  backgroundColor: routeColors[index % routeColors.length], 
                  borderRadius: '50%',
                  marginRight: '0.5rem',
                  border: '2px solid white',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.3)'
                }} />
                <div>
                  <strong>{route.truckId}</strong>
                  <div style={{ fontSize: '0.8rem', color: '#666' }}>
                    {route.totalDistance.toFixed(1)}km • {Math.round(route.totalTime / 60)}h • {route.totalCost.toFixed(0)} MAD
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#555', paddingLeft: '1rem' }}>
                <strong>Stops:</strong> {route.stops.length}
                <br />
                <strong>Efficiency:</strong> {route.efficiency.toFixed(1)}%
              </div>
            </div>
          ))}
          
          <div style={{ marginTop: '1.5rem', padding: '0.75rem', background: '#e8f5e8', borderRadius: '4px' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', color: '#2e7d32' }}>Legend</h4>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '16px', marginRight: '0.5rem' }}>🏭</span>
              <span style={{ fontSize: '0.85rem' }}>Warehouse</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '16px', marginRight: '0.5rem' }}>📍</span>
              <span style={{ fontSize: '0.85rem' }}>Client Stop</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ width: '20px', height: '3px', backgroundColor: '#3388ff', marginRight: '0.5rem' }} />
              <span style={{ fontSize: '0.85rem' }}>Route Path</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default MapVisualization
