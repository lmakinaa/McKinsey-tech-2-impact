import { useState } from 'react'
import { OptimizedRoute, Message } from '../types'

interface ChatBoxProps {
  onRoutesReceived: (routes: OptimizedRoute[]) => void
}

const ChatBox = ({ onRoutesReceived }: ChatBoxProps) => {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      text: input.trim(),
      isUser: true,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      // Parse user input and create a delivery plan
      const deliveryPlan = parseUserInput(userMessage.text)
      
      if (deliveryPlan) {
        // Call the backend to optimize routes
        const response = await fetch('/api/optimize-routes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(deliveryPlan)
        })

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`)
        }

        const result = await response.json()
        
        if (result.error) {
          throw new Error(result.error)
        }

        // Transform the routes and send to parent
        const optimizedRoutes: OptimizedRoute[] = result.routes.map((route: any) => ({
          truckId: route.truckId,
          truckType: route.truckType || 'TS',
          stops: route.stops,
          totalDistance: route.totalDistance,
          totalTime: route.totalTime,
          totalCost: route.totalCost,
          efficiency: 80 // Default efficiency
        }))

        onRoutesReceived(optimizedRoutes)

        // Add agent response
        const agentMessage: Message = {
          id: (Date.now() + 1).toString(),
          text: `✅ Created optimized routes for ${optimizedRoutes.length} trucks serving ${result.summary.clientsServed} clients.\n\n📊 Summary:\n• Total distance: ${result.summary.totalDistance.toFixed(1)} km\n• Total cost: ${result.summary.totalCost.toFixed(0)} MAD\n• Routes created: ${optimizedRoutes.length}\n\nCheck the map above to see the optimized routes!`,
          isUser: false,
          timestamp: new Date(),
          routeData: optimizedRoutes
        }

        setMessages(prev => [...prev, agentMessage])
      } else {
        // Handle generic responses
        const agentMessage: Message = {
          id: (Date.now() + 1).toString(),
          text: "🚛 I can help you optimize tire delivery routes across Morocco!\n\nTry these commands:\n• \"Create routes for 3 clients in Rabat, Sale, and Kenitra\"\n• \"I need delivery plan of today for all the trucks\"\n• \"Plan urgent deliveries for today\"\n• \"Create a large delivery plan for this week\"\n• \"Plan deliveries for tomorrow\"\n• \"Create routes for clients in Casablanca area\"\n\nI'll generate customized delivery plans with multiple trucks and real street routing!",
          isUser: false,
          timestamp: new Date()
        }
        setMessages(prev => [...prev, agentMessage])
      }

    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: `❌ Error: ${error instanceof Error ? error.message : 'Failed to process request'}. Please try again or contact support.`,
        isUser: false,
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const parseUserInput = (input: string) => {
    const lowerInput = input.toLowerCase()
    
    // Define different city locations for variety
    const cities = {
      rabat: { lat: 34.0209, lng: -6.8416 },
      casablanca: { lat: 33.5898, lng: -7.6039 },
      sale: { lat: 34.0531, lng: -6.7985 },
      kenitra: { lat: 34.2610, lng: -6.5802 },
      temara: { lat: 33.9178, lng: -6.9060 },
      mohammedia: { lat: 33.7063, lng: -7.3830 },
      skhirate: { lat: 33.8569, lng: -7.0369 },
      fes: { lat: 34.0181, lng: -5.0078 },
      meknes: { lat: 33.8935, lng: -5.5473 },
      agadir: { lat: 30.4278, lng: -9.5981 }
    }

    const garageNames = [
      "Garage Al Maghrib", "Pneus Express", "Auto Service", "Garage Atlas",
      "Pneus Plus", "Mecanique Moderne", "Service Rapide", "Auto Repair",
      "Garage Central", "Pneus Pro", "Service Auto", "Garage Elite"
    ]

    if (lowerInput.includes('route') || lowerInput.includes('deliver') || lowerInput.includes('client') || 
        lowerInput.includes('plan') || lowerInput.includes('optimize') || lowerInput.includes('tire')) {
      
      // Determine scenario based on input patterns
      let scenario = 'default'
      let numClients = 4  // Increased default
      let selectedCities = ['rabat', 'sale', 'kenitra', 'temara']
      let urgency = 'medium'
      let numTrucks = 3   // Increased default to show multiple trucks

      // Parse for specific scenarios
      if (lowerInput.includes('urgent') || lowerInput.includes('emergency')) {
        urgency = 'high'
        scenario = 'urgent'
        numClients = 3
        numTrucks = 2
      } else if (lowerInput.includes('tomorrow') || lowerInput.includes('next day')) {
        scenario = 'tomorrow'
        numClients = 4
        numTrucks = 3
      } else if (lowerInput.includes('week') || lowerInput.includes('weekly')) {
        scenario = 'weekly'
        numClients = 8
        numTrucks = 5
      } else if (lowerInput.includes('small') || lowerInput.includes('few')) {
        numClients = 2
        numTrucks = 1
      } else if (lowerInput.includes('large') || lowerInput.includes('big') || lowerInput.includes('many')) {
        numClients = 10
        numTrucks = 6
      } else if (lowerInput.includes('all trucks') || lowerInput.includes('all the trucks')) {
        scenario = 'all_trucks'
        numClients = 12
        numTrucks = 8  // Show many trucks for "all trucks" request
      } else if (lowerInput.includes('today') && lowerInput.includes('all')) {
        scenario = 'today_all'
        numClients = 8
        numTrucks = 5
      }

      // Parse for specific cities
      if (lowerInput.includes('casablanca')) selectedCities = ['casablanca', 'mohammedia', 'temara']
      else if (lowerInput.includes('fes')) selectedCities = ['fes', 'meknes', 'kenitra']
      else if (lowerInput.includes('agadir')) selectedCities = ['agadir', 'casablanca', 'mohammedia']
      else if (lowerInput.includes('north')) selectedCities = ['rabat', 'sale', 'kenitra', 'temara']
      else if (lowerInput.includes('south')) selectedCities = ['casablanca', 'mohammedia', 'agadir']
      else if (scenario === 'all_trucks' || scenario === 'today_all' || scenario === 'weekly') {
        // For large scenarios, use many cities
        selectedCities = ['rabat', 'casablanca', 'sale', 'kenitra', 'temara', 'mohammedia', 'skhirate', 'fes', 'meknes', 'agadir']
      }

      // Generate varied client data
      const clients = []
      const usedCities: string[] = []
      
      for (let i = 0; i < Math.min(numClients, Object.keys(cities).length); i++) {
        let cityKey
        if (i < selectedCities.length) {
          cityKey = selectedCities[i]
        } else {
          // Pick random city not already used
          const availableCities = Object.keys(cities).filter(c => !usedCities.includes(c))
          cityKey = availableCities[Math.floor(Math.random() * availableCities.length)]
        }
        
        if (!cityKey || usedCities.includes(cityKey)) {
          cityKey = Object.keys(cities)[i % Object.keys(cities).length]
        }
        
        usedCities.push(cityKey)
        
        const city = cities[cityKey as keyof typeof cities]
        const garageName = garageNames[i % garageNames.length]
        
        // Generate varied tire orders
        const tireTypes = ['A', 'B', 'C']
        const tires = []
        const numTireTypes = Math.floor(Math.random() * 2) + 1 // 1-2 tire types
        
        for (let j = 0; j < numTireTypes; j++) {
          const type = tireTypes[j % tireTypes.length]
          const quantity = Math.floor(Math.random() * 8) + 1 // 1-8 tires
          tires.push({ type, quantity })
        }
        
        const weight = tires.reduce((sum, tire) => sum + (tire.quantity * 0.025), 0) // 25kg per tire
           // Set time windows based on urgency
      let timeWindow
      if (urgency === 'high') {
        timeWindow = { start: "07:00", end: "12:00" }
      } else if (scenario === 'tomorrow') {
        timeWindow = { start: "08:00", end: "18:00" }
      } else {
        timeWindow = { start: "09:00", end: "17:00" }
      }
      
      clients.push({
        id: `client-${i + 1}`,
        name: `${garageName} ${cityKey.charAt(0).toUpperCase() + cityKey.slice(1)}`,
        coordinates: city,
        delivery: {
          tires,
          weight: Math.round(weight * 100) / 100,
          priority: urgency
        },
        timeWindow
      })
    }

    // Generate appropriate truck fleet - ensure we have multiple trucks for better visualization
    const trucks = []
    const minTrucks = Math.max(2, Math.ceil(numClients / 2)) // At least 2 trucks, more for larger orders
    const actualNumTrucks = Math.min(numTrucks, minTrucks + 2) // Don't go overboard
    
    for (let i = 0; i < actualNumTrucks; i++) {
      trucks.push({
        id: `TS${String(i + 1).padStart(3, '0')}`,
        capacity: 1.2 + (Math.random() * 0.8), // 1.2-2.0 tons
        costPerKm: 1.04 + (Math.random() * 0.2), // 1.04-1.24 MAD/km
        availability: Math.random() > 0.1 ? 1.0 : 0.8 // Mostly available
      })
    }

      return {
        warehouse: {
          name: "CFC Distribution Hub",
          coordinates: { lat: 33.5898, lng: -7.6039 } // Casablanca
        },
        clients,
        trucks
      }
    }
    
    return null
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="chat-container">
      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-state">
            <p>💬 Chat with the AI to create optimized delivery routes</p>
            <p style={{ fontSize: '0.9rem', opacity: 0.7 }}>
              Try: "Create delivery routes for clients in Rabat, Sale, and Kenitra"
            </p>
          </div>
        )}
        
        {messages.map((message) => (
          <div
            key={message.id}
            className={`message ${message.isUser ? 'user' : 'agent'}`}
          >
            <div className="message-content">
              <div style={{ whiteSpace: 'pre-wrap' }}>{message.text}</div>
              <div className="message-time">
                {message.timestamp.toLocaleTimeString()}
              </div>
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="message agent">
            <div className="message-content">
              <div className="loading-indicator">
                <div className="spinner"></div>
                <span>Creating optimized routes...</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="chat-input">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Ask me to create delivery routes..."
          disabled={isLoading}
          rows={2}
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim() || isLoading}
          className="chat-send-btn"
        >
          {isLoading ? <div className="spinner"></div> : 'Send'}
        </button>
      </div>
    </div>
  )
}

export default ChatBox
