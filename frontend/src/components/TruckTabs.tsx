import { OptimizedRoute } from '../types'

interface TruckTabsProps {
  routes: OptimizedRoute[]
  selectedTruckId: string | null
  onTruckSelect: (truckId: string | null) => void
}

const TruckTabs = ({ routes, selectedTruckId, onTruckSelect }: TruckTabsProps) => {
  if (routes.length === 0) {
    return (
      <div className="truck-tabs">
        <div className="truck-tabs-header">
          <h3>🚚 Trucks</h3>
        </div>
        <div className="empty-state">
          <p>No routes available</p>
          <p>Chat below to create delivery routes</p>
        </div>
      </div>
    )
  }

  const totalDistance = routes.reduce((sum, route) => sum + route.totalDistance, 0)
  const totalCost = routes.reduce((sum, route) => sum + route.totalCost, 0)
  const totalStops = routes.reduce((sum, route) => sum + route.stops.filter(stop => stop.type === 'client').length, 0)

  return (
    <div className="truck-tabs">
      <div className="truck-tabs-header">
        <h3>🚚 Trucks ({routes.length})</h3>
      </div>
      <div className="truck-tabs-list">
        {/* All Trucks Summary Tab */}
        <div
          className={`truck-tab ${selectedTruckId === null ? 'active' : ''}`}
          onClick={() => onTruckSelect(null)}
          style={{ borderBottom: '2px solid #e0e0e0', marginBottom: '8px' }}
        >
          <div className="truck-info">
            <h4>📊 All Trucks Summary</h4>
            <div className="truck-metrics">
              <span className="truck-metric">{totalDistance.toFixed(1)} km total</span>
              <span className="truck-metric">{totalCost.toFixed(0)} MAD total</span>
            </div>
            <div className="truck-stops">
              {totalStops} total stops across {routes.length} trucks
            </div>
          </div>
        </div>

        {/* Individual Truck Tabs */}
        {routes.map((route) => (
          <div
            key={route.truckId}
            className={`truck-tab ${selectedTruckId === route.truckId ? 'active' : ''}`}
            onClick={() => onTruckSelect(route.truckId)}
          >
            <div className="truck-info">
              <h4>{route.truckId}</h4>
              <div className="truck-metrics">
                <span className="truck-metric">{route.totalDistance.toFixed(1)} km</span>
                <span className="truck-metric">{route.totalCost.toFixed(0)} MAD</span>
              </div>
              <div className="truck-stops">
                {route.stops.filter(stop => stop.type === 'client').length} stops
              </div>
              {/* Show route details */}
              <div className="route-details" style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                <div>📍 Route: {route.stops.map(stop => stop.name).join(' → ')}</div>
                {route.stops.filter(stop => stop.delivery).length > 0 && (
                  <div style={{ marginTop: '4px' }}>
                    🔩 Deliveries: {route.stops
                      .filter(stop => stop.delivery)
                      .map(stop => stop.delivery?.tires.map(tire => `${tire.quantity}x${tire.type}`).join(', '))
                      .join(' | ')}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default TruckTabs
