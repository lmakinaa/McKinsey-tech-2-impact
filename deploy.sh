#!/bin/bash

# MVP4 Deployment Script
# Deploys the last mile delivery optimization system

set -e

echo "🚀 Deploying MVP4 Last Mile Delivery Optimization System..."

# Check if required tools are installed
command -v docker >/dev/null 2>&1 || { echo "❌ Docker is required but not installed. Aborting." >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "❌ Node.js is required but not installed. Aborting." >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "❌ npm is required but not installed. Aborting." >&2; exit 1; }

# Build and start backend service
echo "🔧 Building backend service..."
cd backend
docker build -t mvp4-backend .
echo "🚀 Starting backend service on port 8000..."
docker run -d --name mvp4-backend -p 8000:8000 mvp4-backend
cd ..

# Install frontend dependencies and start development server
echo "🔧 Installing frontend dependencies..."
cd frontend
npm install
echo "🚀 Starting frontend development server on port 5173..."
npm run dev -- --host 0.0.0.0 
FRONTEND_PID=$!
cd ..

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 10

# Check if services are running
echo "🔍 Checking service health..."

# Check backend
if curl -f http://localhost:8000/health > /dev/null 2>&1; then
    echo "✅ Backend service is running on http://localhost:8000"
else
    echo "❌ Backend service failed to start"
    docker logs mvp4-backend
    exit 1
fi

# Check frontend (just check if port is open)
if nc -z localhost 5173 > /dev/null 2>&1; then
    echo "✅ Frontend service is running on http://localhost:5173"
else
    echo "❌ Frontend service failed to start"
    kill $FRONTEND_PID 2>/dev/null || true
    exit 1
fi

echo ""
echo "🎉 MVP4 Last Mile Delivery Optimization System deployed successfully!"
echo ""
echo "📍 Services:"
echo "   Frontend: http://localhost:5173"
echo "   Backend API: http://localhost:8000"
echo "   API Docs: http://localhost:8000/docs"
echo ""
echo "🛑 To stop services:"
echo "   docker stop mvp4-backend && docker rm mvp4-backend"
echo "   kill $FRONTEND_PID"
echo ""
echo "🚚 Ready to optimize delivery routes!"
