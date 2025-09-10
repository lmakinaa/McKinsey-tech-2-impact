import { useState } from 'react'
import { DeliveryPlan, Client, Truck, Warehouse, TireOrder, TimeWindow } from '../types'

interface DeliveryPlannerProps {
  onPlanSubmit: (plan: DeliveryPlan) => void
}

const DeliveryPlanner = ({ onPlanSubmit }: DeliveryPlannerProps) => {
  const [warehouse] = useState<Warehouse>({
    name: 'CFC Casablanca',
    location: 'Casablanca, Morocco',
    coordinates: { lat: 33.5898, lng: -7.6039 }
  })

  const [clients, setClients] = useState<Client[]>([])
  const [trucks] = useState<Truck[]>([
    {
      id: 'TS001',
      type: 'TS',
      capacity: 1.2,
      avgSpeed: 90,
      loadTime: 30,
      targetFillRate: 75,
      availability: ['2025-09-06', '2025-09-07', '2025-09-08'],
      costPerKm: 1.04
    },
    {
      id: 'TL001',
      type: 'TL',
      capacity: 3.0,
      avgSpeed: 90,
      loadTime: 45,
      targetFillRate: 85,
      availability: ['2025-09-06', '2025-09-07', '2025-09-08'],
      costPerKm: 1.04
    }
  ])

  const [newClient, setNewClient] = useState<Partial<Client>>({
    name: '',
    location: '',
    coordinates: { lat: 33.5898, lng: -7.6039 },
    demand: [{ type: 'A', quantity: 1 }],
    deliveryDate: '2025-09-06',
    timeWindow: { start: '09:00', end: '17:00' }
  })

  const handleAddClient = () => {
    if (newClient.name && newClient.location) {
      const client: Client = {
        id: `client-${clients.length + 1}`,
        name: newClient.name,
        location: newClient.location,
        coordinates: newClient.coordinates || { lat: 33.5898, lng: -7.6039 },
        demand: newClient.demand || [{ type: 'A', quantity: 1 }],
        deliveryDate: newClient.deliveryDate || '2025-09-06',
        timeWindow: newClient.timeWindow || { start: '09:00', end: '17:00' }
      }
      setClients([...clients, client])
      setNewClient({
        name: '',
        location: '',
        coordinates: { lat: 33.5898, lng: -7.6039 },
        demand: [{ type: 'A', quantity: 1 }],
        deliveryDate: '2025-09-06',
        timeWindow: { start: '09:00', end: '17:00' }
      })
    }
  }

  const handleSubmitPlan = () => {
    if (clients.length > 0) {
      const plan: DeliveryPlan = {
        warehouse,
        clients,
        trucks,
        date: '2025-09-06'
      }
      onPlanSubmit(plan)
    }
  }

  const addSampleClients = () => {
    const sampleClients: Client[] = [
      {
        id: 'client-1',
        name: 'Garage Al Maghrib',
        location: 'Rabat',
        coordinates: { lat: 34.0209, lng: -6.8416 },
        demand: [{ type: 'A', quantity: 4 }, { type: 'B', quantity: 2 }],
        deliveryDate: '2025-09-06',
        timeWindow: { start: '09:00', end: '17:00' }
      },
      {
        id: 'client-2',
        name: 'Pneus Express',
        location: 'Sale',
        coordinates: { lat: 34.0531, lng: -6.7985 },
        demand: [{ type: 'A', quantity: 3 }, { type: 'B', quantity: 1 }],
        deliveryDate: '2025-09-06',
        timeWindow: { start: '10:00', end: '16:00' }
      },
      {
        id: 'client-3',
        name: 'Auto Service Kenitra',
        location: 'Kenitra',
        coordinates: { lat: 34.2610, lng: -6.5802 },
        demand: [{ type: 'B', quantity: 5 }],
        deliveryDate: '2025-09-06',
        timeWindow: { start: '08:00', end: '15:00' }
      }
    ]
    setClients(sampleClients)
  }

  return (
    <div className="component-container">
      <div className="component-header">
        <h2>📋 Delivery Planner</h2>
        <p>Plan your tire deliveries across Morocco</p>
      </div>

      <div className="form-section">
        <h3>Warehouse Information</h3>
        <div className="form-grid">
          <div className="form-field">
            <label>Warehouse Name</label>
            <input type="text" value={warehouse.name} disabled />
          </div>
          <div className="form-field">
            <label>Location</label>
            <input type="text" value={warehouse.location} disabled />
          </div>
          <div className="form-field">
            <label>Coordinates</label>
            <input type="text" value={`${warehouse.coordinates.lat}, ${warehouse.coordinates.lng}`} disabled />
          </div>
        </div>
      </div>

      <div className="form-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3>Client List ({clients.length})</h3>
          <button className="btn btn-secondary" onClick={addSampleClients}>
            Add Sample Clients
          </button>
        </div>
        
        {clients.length > 0 && (
          <div style={{ marginBottom: '1rem' }}>
            {clients.map((client, index) => (
              <div key={client.id} className="card">
                <div className="card-header">
                  <h4 className="card-title">{client.name}</h4>
                  <button 
                    className="btn btn-secondary"
                    onClick={() => setClients(clients.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                </div>
                <p><strong>Location:</strong> {client.location}</p>
                <p><strong>Demand:</strong> {client.demand.map(d => `${d.quantity}x Type ${d.type}`).join(', ')}</p>
                <p><strong>Time Window:</strong> {client.timeWindow.start} - {client.timeWindow.end}</p>
              </div>
            ))}
          </div>
        )}

        <h4>Add New Client</h4>
        <div className="form-grid">
          <div className="form-field">
            <label>Client Name</label>
            <input 
              type="text" 
              value={newClient.name || ''} 
              onChange={(e) => setNewClient({...newClient, name: e.target.value})}
              placeholder="e.g., Garage Al Maghrib"
            />
          </div>
          <div className="form-field">
            <label>Location</label>
            <input 
              type="text" 
              value={newClient.location || ''} 
              onChange={(e) => setNewClient({...newClient, location: e.target.value})}
              placeholder="e.g., Rabat"
            />
          </div>
          <div className="form-field">
            <label>Latitude</label>
            <input 
              type="number" 
              step="0.0001"
              value={newClient.coordinates?.lat || 33.5898} 
              onChange={(e) => setNewClient({
                ...newClient, 
                coordinates: { ...newClient.coordinates!, lat: parseFloat(e.target.value) }
              })}
            />
          </div>
          <div className="form-field">
            <label>Longitude</label>
            <input 
              type="number" 
              step="0.0001"
              value={newClient.coordinates?.lng || -7.6039} 
              onChange={(e) => setNewClient({
                ...newClient, 
                coordinates: { ...newClient.coordinates!, lng: parseFloat(e.target.value) }
              })}
            />
          </div>
        </div>
        
        <div className="form-grid">
          <div className="form-field">
            <label>Type A Tires</label>
            <input 
              type="number" 
              min="0"
              value={newClient.demand?.[0]?.quantity || 0} 
              onChange={(e) => {
                const demand = [...(newClient.demand || [{ type: 'A', quantity: 0 }])]
                demand[0] = { type: 'A', quantity: parseInt(e.target.value) || 0 }
                setNewClient({...newClient, demand})
              }}
            />
          </div>
          <div className="form-field">
            <label>Type B Tires</label>
            <input 
              type="number" 
              min="0"
              value={newClient.demand?.[1]?.quantity || 0} 
              onChange={(e) => {
                const demand = [...(newClient.demand || [{ type: 'A', quantity: 0 }])]
                if (demand.length < 2) demand.push({ type: 'B', quantity: 0 })
                demand[1] = { type: 'B', quantity: parseInt(e.target.value) || 0 }
                setNewClient({...newClient, demand})
              }}
            />
          </div>
          <div className="form-field">
            <label>Start Time</label>
            <input 
              type="time" 
              value={newClient.timeWindow?.start || '09:00'} 
              onChange={(e) => setNewClient({
                ...newClient, 
                timeWindow: { ...newClient.timeWindow!, start: e.target.value }
              })}
            />
          </div>
          <div className="form-field">
            <label>End Time</label>
            <input 
              type="time" 
              value={newClient.timeWindow?.end || '17:00'} 
              onChange={(e) => setNewClient({
                ...newClient, 
                timeWindow: { ...newClient.timeWindow!, end: e.target.value }
              })}
            />
          </div>
        </div>
        
        <button className="btn btn-secondary" onClick={handleAddClient}>
          Add Client
        </button>
      </div>

      <div className="form-section">
        <h3>Available Trucks ({trucks.length})</h3>
        {trucks.map((truck) => (
          <div key={truck.id} className="card">
            <h4 className="card-title">{truck.id} ({truck.type})</h4>
            <p><strong>Capacity:</strong> {truck.capacity} tons</p>
            <p><strong>Speed:</strong> {truck.avgSpeed} km/h</p>
            <p><strong>Fill Rate:</strong> {truck.targetFillRate}%</p>
          </div>
        ))}
      </div>

      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <button 
          className="btn btn-primary"
          onClick={handleSubmitPlan}
          disabled={clients.length === 0}
        >
          Create Delivery Plan ({clients.length} clients)
        </button>
      </div>
    </div>
  )
}

export default DeliveryPlanner
