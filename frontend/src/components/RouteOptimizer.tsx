import { useState } from 'react'
import { DeliveryPlan, OptimizedRoute, RouteStop } from '../types'
import { optimizeRoutes } from '../services/routeService'

interface RouteOptimizerProps {
  deliveryPlan: DeliveryPlan
  onRoutesOptimized: (routes: OptimizedRoute[]) => void
}

const RouteOptimizer = ({ deliveryPlan, onRoutesOptimized }: RouteOptimizerProps) => {
  const [optimizedRoutes, setOptimizedRoutes] = useState<OptimizedRoute[]>([])
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [metrics, setMetrics] = useState({
    totalDistance: 0,
    totalCost: 0,
    totalTime: 0,
    efficiency: 0
  })

  const handleOptimizeRoutes = async () => {
    setIsOptimizing(true)
    try {
      const result = await optimizeRoutes(deliveryPlan)
      setOptimizedRoutes(result.routes)
      setMetrics({
        totalDistance: result.summary.totalDistance,
        totalCost: result.summary.totalCost,
        totalTime: result.summary.totalTime,
        efficiency: result.summary.efficiency
      })
      onRoutesOptimized(result.routes)
    } catch (error) {
      console.error('Route optimization failed:', error)
    } finally {
      setIsOptimizing(false)
    }
  }

  return (
    <div className="component-container">
      <div className="component-header">
        <h2>🛣️ Route Optimizer</h2>
        <p>Optimize delivery routes using Google OR-Tools</p>
      </div>

      <div className="form-section">
        <h3>Delivery Plan Summary</h3>
        <div className="route-metrics">
          <div className="metric">
            <div className="metric-value">{deliveryPlan.clients.length}</div>
            <div className="metric-label">Clients</div>
          </div>
          <div className="metric">
            <div className="metric-value">{deliveryPlan.trucks.length}</div>
            <div className="metric-label">Trucks</div>
          </div>
          <div className="metric">
            <div className="metric-value">
              {deliveryPlan.clients.reduce((total, client) => 
                total + client.demand.reduce((sum, tire) => sum + tire.quantity, 0), 0
              )}
            </div>
            <div className="metric-label">Total Tires</div>
          </div>
        </div>
      </div>

      <div className="form-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3>Route Optimization</h3>
          <button 
            className="btn btn-primary"
            onClick={handleOptimizeRoutes}
            disabled={isOptimizing}
          >
            {isOptimizing ? (
              <div className="loading">
                <div className="spinner"></div>
                Optimizing Routes...
              </div>
            ) : (
              '⚡ Optimize Routes'
            )}
          </button>
        </div>

        {optimizedRoutes.length > 0 && (
          <>
            <div className="route-metrics">
              <div className="metric">
                <div className="metric-value">{metrics.totalDistance.toFixed(1)}</div>
                <div className="metric-label">km Total</div>
              </div>
              <div className="metric">
                <div className="metric-value">{metrics.totalCost.toFixed(0)}</div>
                <div className="metric-label">MAD Cost</div>
              </div>
              <div className="metric">
                <div className="metric-value">{Math.round(metrics.totalTime / 60)}</div>
                <div className="metric-label">Hours</div>
              </div>
              <div className="metric">
                <div className="metric-value">{metrics.efficiency.toFixed(1)}%</div>
                <div className="metric-label">Efficiency</div>
              </div>
            </div>

            <div style={{ marginTop: '2rem' }}>
              <h4>Optimized Routes ({optimizedRoutes.length})</h4>
              {optimizedRoutes.map((route, index) => (
                <div key={route.truckId} className="card">
                  <div className="card-header">
                    <h5 className="card-title">
                      🚚 {route.truckId} ({route.truckType})
                    </h5>
                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.9rem', color: '#666' }}>
                      <span>{route.totalDistance.toFixed(1)} km</span>
                      <span>{Math.round(route.totalTime / 60)}h {Math.round(route.totalTime % 60)}m</span>
                      <span>{route.totalCost.toFixed(0)} MAD</span>
                    </div>
                  </div>
                  
                  <div>
                    <h6 style={{ marginBottom: '0.5rem' }}>Route Stops ({route.stops.length})</h6>
                    {route.stops.map((stop, stopIndex) => (
                      <div 
                        key={stopIndex}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '0.5rem',
                          margin: '0.25rem 0',
                          backgroundColor: stop.type === 'warehouse' ? '#fff3e0' : '#e3f2fd',
                          borderRadius: '4px',
                          borderLeft: `4px solid ${stop.type === 'warehouse' ? '#ff9800' : '#2196f3'}`
                        }}
                      >
                        <div style={{ marginRight: '0.5rem', fontSize: '1.2rem' }}>
                          {stop.type === 'warehouse' ? '🏭' : '🏪'}
                        </div>
                        <div style={{ flex: 1 }}>
                          <strong>{stop.name}</strong>
                          {stop.delivery && (
                            <div style={{ fontSize: '0.85rem', color: '#666' }}>
                              {stop.delivery.tires.map(tire => 
                                `${tire.quantity}x Type ${tire.type}`
                              ).join(', ')} ({stop.delivery.weight}kg)
                            </div>
                          )}
                          {stop.timeWindow && (
                            <div style={{ fontSize: '0.8rem', color: '#888' }}>
                              {stop.timeWindow.start} - {stop.timeWindow.end}
                              {stop.estimatedArrival && ` • ETA: ${stop.estimatedArrival}`}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ textAlign: 'center', marginTop: '2rem' }}>
              <button 
                className="btn btn-success"
                onClick={() => onRoutesOptimized(optimizedRoutes)}
              >
                🗺️ View on Map
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default RouteOptimizer
