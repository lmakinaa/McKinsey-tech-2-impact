# MVP4 - Last Mile Delivery Optimizer

Advanced last-mile delivery optimization system with interactive map visualization for tire distribution in Morocco.

## 🚀 Features

### Frontend
- **React + TypeScript** modern web application
- **Interactive Map Visualization** using Leaflet
- **Route Optimization Interface** with Google OR-Tools integration
- **Agent Chat Interface** for natural language delivery planning
- **Real-time Route Metrics** and performance analytics

### Backend
- **Google OR-Tools** route optimization engine
- **FastAPI** REST API service
- **Geospatial Calculations** using Geopy
- **Constraint Solving** for capacity and time window optimization
- **Comprehensive Metrics** calculation

### Agent Integration
- **ARK Agent** with natural language processing
- **Tool Integration** for route optimization and map generation
- **JSON-structured** delivery plan outputs

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   React Frontend │────│   FastAPI Backend │────│  Google OR-Tools │
│   (Port 5173)    │    │   (Port 8000)     │    │   Optimization   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                        │
         │              ┌─────────────────┐
         └──────────────│   ARK Agent     │
                        │  (Port 8080)    │
                        └─────────────────┘
```

## 🛠️ Technology Stack

### Frontend
- **React 18** with TypeScript
- **Leaflet** for interactive maps
- **Vite** for fast development
- **CSS3** with modern styling

### Backend
- **Python 3.11** with FastAPI
- **Google OR-Tools 9.8** for optimization
- **Geopy** for distance calculations
- **Pydantic** for data validation
- **Docker** for containerization

### Integration
- **ARK Framework** for agent orchestration
- **HTTP Tools** for service communication
- **CORS** enabled for cross-origin requests

## 🚀 Quick Start

### Prerequisites
- Docker
- Node.js 18+
- npm or yarn
- ARK framework (optional)

### 1. Deploy the System
```bash
./deploy.sh
```

This will:
- Build and start the backend service (port 8000)
- Install frontend dependencies and start dev server (port 5173)
- Validate service health

### 2. Access the Application
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

### 3. Manual Setup (Alternative)

#### Backend Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## 📋 Usage

### 1. Delivery Planner
- Create delivery plans manually
- Add clients with coordinates and tire demands
- Configure time windows and delivery requirements

### 2. Agent Chat
- Natural language interaction: "Create a delivery plan for 3 clients in Rabat, Sale, and Kenitra"
- Automated plan generation from text descriptions
- Integration with ARK agent framework

### 3. Route Optimizer
- Google OR-Tools powered optimization
- Capacity constraint handling
- Time window optimization
- Cost minimization

### 4. Map Visualization
- Interactive Leaflet maps
- Route path visualization
- Stop markers with detailed information
- Performance metrics overlay

## 🎯 Example Usage

### Creating a Delivery Plan via Chat
```
User: "Create a delivery plan for today with 3 clients:
- Garage Al Maghrib in Rabat needs 4 Type A and 2 Type B tires, 9am-5pm
- Pneus Express in Sale needs 3 Type A tires, 10am-4pm  
- Auto Service Kenitra needs 5 Type B tires, 8am-3pm"

Agent: "I'll create an optimized delivery plan for your 3 clients..."
```

### Manual Planning
1. Go to **Plan Deliveries** tab
2. Click **Add Sample Clients** or add manually
3. Configure client locations, demands, and time windows
4. Click **Create Delivery Plan**

### Route Optimization
1. From delivery plan, go to **Route Optimizer**
2. Click **Optimize Routes** 
3. Review optimized assignments and metrics
4. Click **View on Map** for visualization

## 🔧 Configuration

### Environment Variables
```bash
# Backend
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
API_HOST=0.0.0.0
API_PORT=8000

# Frontend
VITE_API_URL=http://localhost:8000
```

### Warehouse Configuration
Default warehouse: **CFC Casablanca** (33.5898, -7.6039)

### Fleet Configuration
- **TS Trucks**: 1.2 tons capacity, 75% fill rate target
- **TL Trucks**: 3.0 tons capacity, 85% fill rate target
- **Cost**: 1.04 MAD per km

## 🗺️ Map Features

- **Interactive Navigation**: Pan, zoom, and explore routes
- **Route Visualization**: Color-coded paths for each truck
- **Stop Markers**: Warehouse and client locations with details
- **Popup Information**: Delivery details, time windows, ETAs
- **Legend**: Clear identification of different route elements

## 📊 Metrics & Analytics

### Route Metrics
- Total distance (km)
- Total cost (MAD)
- Total time (hours)
- Efficiency percentage
- Clients served per route

### Optimization Benefits
- Minimized total travel distance
- Optimized truck utilization
- Time window compliance
- Capacity constraint satisfaction

## 🐳 Docker Deployment

### Backend Service
```bash
cd backend
docker build -t mvp4-backend .
docker run -p 8000:8000 mvp4-backend
```

### Full Stack with Docker Compose (Optional)
```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
  frontend:
    build: ./frontend  
    ports:
      - "5173:5173"
    depends_on:
      - backend
```

## 🔧 Development

### Adding New Features
1. **Frontend**: Add components in `src/components/`
2. **Backend**: Add endpoints in `main.py`
3. **Optimization**: Modify algorithms in `route_optimizer.py`

### Testing
```bash
# Frontend
cd frontend
npm test

# Backend  
cd backend
python -m pytest
```

## 🚨 Troubleshooting

### Common Issues

#### Backend not starting
- Check Docker is running
- Verify port 8000 is available
- Check logs: `docker logs mvp4-backend`

#### Frontend build issues
- Clear node_modules: `rm -rf node_modules && npm install`
- Check Node.js version: `node --version` (should be 18+)

#### Route optimization fails
- Verify backend service health: `curl http://localhost:8000/health`
- Check client coordinates are valid
- Ensure truck capacity > total demand

#### Map not loading
- Check Leaflet CSS is loaded
- Verify coordinates are in valid range
- Check browser console for errors

### Performance Optimization
- Use fewer stops per route for faster optimization
- Reduce OR-Tools time limit for quicker results
- Cache distance calculations for repeated requests

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📄 License

This project is part of the ARK agents-at-scale framework.

## 🎉 Success!

You now have a fully functional last-mile delivery optimization system with:
- ✅ Interactive web interface
- ✅ Google OR-Tools route optimization
- ✅ Leaflet map visualization  
- ✅ Agent integration
- ✅ Real-time metrics
- ✅ Docker deployment

Happy optimizing! 🚚📍
