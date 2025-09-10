import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet-routing-machine'
import { OptimizedRoute } from '../types'
import 'leaflet/dist/leaflet.css'
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css'

interface MapViewProps {
  routes: OptimizedRoute[]
  selectedTruckId: string | null
}

const MapView = ({ routes, selectedTruckId }: MapViewProps) => {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<L.Map | null>(null)
  const routingControlsRef = useRef<any[]>([])

  const routeColors = ['#3388ff', '#ff3333', '#33ff33', '#ff33ff', '#ffff33', '#ff8800']

  useEffect(() => {
    if (!mapRef.current) return

    // Initialize map if not exists
    if (!mapInstance.current) {
      mapInstance.current = L.map(mapRef.current).setView([33.5898, -7.6039], 10)
      
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapInstance.current)
    }

    const map = mapInstance.current

    // Clear existing layers and routing controls
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.Polyline) {
        map.removeLayer(layer)
      }
    })
    
    // Clear existing routing controls
    routingControlsRef.current.forEach(control => {
      if (control && map.hasLayer(control)) {
        map.removeControl(control)
      }
    })
    routingControlsRef.current = []

    if (routes.length === 0) return

    const bounds = L.latLngBounds([])

    // Determine which routes to show
    const routesToShow = selectedTruckId 
      ? routes.filter(route => route.truckId === selectedTruckId)
      : routes // Show all routes when no specific truck is selected

    // Add routes to map
    routesToShow.forEach((route, routeIndex) => {
      const color = routeColors[routeIndex % routeColors.length]
      
      // Create route with proper street routing using Leaflet Routing Machine
      const waypoints = route.stops.map(stop => 
        L.latLng(stop.coordinates.lat, stop.coordinates.lng)
      )
      
      if (waypoints.length >= 2) {
        // Use Leaflet Routing Machine for actual street routing
        const routingControl = (L as any).Routing.control({
          waypoints: waypoints,
          routeWhileDragging: false,
          addWaypoints: false,
          createMarker: function() { return null; }, // Don't create default markers
          lineOptions: {
            styles: [{
              color: color,
              weight: selectedTruckId ? 5 : 4,
              opacity: selectedTruckId ? 1 : 0.8
            }]
          },
          show: false, // Don't show the routing instructions panel
          router: (L as any).Routing.osrmv1({
            serviceUrl: 'https://router.project-osrm.org/route/v1',
            profile: 'driving'
          })
        }).addTo(map)

        // Store routing control for cleanup
        routingControlsRef.current.push(routingControl)
      }

      // Add route label at the start of the route (after warehouse)
      if (route.stops.length > 1) {
        const firstClientStop = route.stops.find(stop => stop.type === 'client')
        if (firstClientStop) {
          const labelIcon = L.divIcon({
            html: `<div style="
              background-color: ${color}; 
              color: white; 
              padding: 2px 6px; 
              border-radius: 4px; 
              font-size: 10px; 
              font-weight: bold; 
              white-space: nowrap;
              box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            ">${route.truckId}</div>`,
            iconSize: [60, 20],
            iconAnchor: [30, 10],
          })
          
          L.marker([firstClientStop.coordinates.lat, firstClientStop.coordinates.lng], { 
            icon: labelIcon,
            zIndexOffset: 1000 
          }).addTo(map)
        }
      }

      // Add markers for each stop
      route.stops.forEach((stop, stopIndex) => {
        const isWarehouse = stop.type === 'warehouse'
        
        // For warehouse, use a different icon that's visible across all routes
        const icon = L.divIcon({
          html: `<div style="
            background-color: ${isWarehouse ? '#ff6b6b' : color}; 
            width: ${selectedTruckId ? '32px' : '28px'}; 
            height: ${selectedTruckId ? '32px' : '28px'}; 
            border-radius: 50%; 
            border: 3px solid white; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            color: white; 
            font-weight: bold; 
            font-size: ${selectedTruckId ? '14px' : '11px'};
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
            z-index: ${isWarehouse ? 1000 : 100};
          ">${isWarehouse ? '🏭' : stopIndex}</div>`,
          iconSize: [selectedTruckId ? 32 : 28, selectedTruckId ? 32 : 28],
          iconAnchor: [selectedTruckId ? 16 : 14, selectedTruckId ? 16 : 14],
        })

        const marker = L.marker([stop.coordinates.lat, stop.coordinates.lng], { 
          icon,
          zIndexOffset: isWarehouse ? 1000 : 100 
        }).addTo(map)

        // Create popup content
        let popupContent = `<div style="min-width: 200px;">
          <h4 style="margin: 0 0 8px 0; color: ${color};">${stop.name}</h4>
          <p style="margin: 2px 0; font-size: 13px;"><strong>Truck:</strong> ${route.truckId}</p>
          <p style="margin: 2px 0; font-size: 13px;"><strong>Stop:</strong> ${stopIndex} of ${route.stops.length - 1}</p>`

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

        popupContent += `</div>`
        marker.bindPopup(popupContent)
        bounds.extend([stop.coordinates.lat, stop.coordinates.lng])
      })
    })

    // Fit map to show routes
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [20, 20] })
    }

  }, [routes, selectedTruckId])

  useEffect(() => {
    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [])

  if (routes.length === 0) {
    return (
      <div className="map-container">
        <div className="map-placeholder">
          🗺️ Map will appear here when routes are created
        </div>
      </div>
    )
  }

  return (
    <div className="map-container">
      <div ref={mapRef} style={{ height: '100%', width: '100%' }} />
    </div>
  )
}

export default MapView
