import { useState } from 'react'
import TruckTabs from './components/TruckTabs'
import MapView from './components/MapView'
import ChatBox from './components/ChatBox'
import { OptimizedRoute } from './types'
import './App.css'

function App() {
  const [optimizedRoutes, setOptimizedRoutes] = useState<OptimizedRoute[]>([])
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null)

  const handleRoutesReceived = (routes: OptimizedRoute[]) => {
    setOptimizedRoutes(routes)
    // Start with "All Trucks" view (null) to show all routes
    setSelectedTruckId(null)
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>🚚 LogistiX</h1>
        <p>Chat to create routes and visualize on the map</p>
      </header>

      <div className="main-layout">
        {/* Top section: Truck tabs + Map */}
        <div className="top-section">
          <div className="left-panel">
            <TruckTabs 
              routes={optimizedRoutes}
              selectedTruckId={selectedTruckId}
              onTruckSelect={(truckId: string | null) => setSelectedTruckId(truckId)}
            />
          </div>
          <div className="right-panel">
            <MapView 
              routes={optimizedRoutes}
              selectedTruckId={selectedTruckId}
            />
          </div>
        </div>

        {/* Bottom section: Chat */}
        <div className="bottom-section">
          <ChatBox onRoutesReceived={handleRoutesReceived} />
        </div>
      </div>
    </div>
  )
}

export default App
