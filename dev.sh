#!/bin/bash

# MVP4 Local Development Script
# For development without Docker

set -e

echo "🚀 Starting MVP4 Development Environment..."

# Check if Python is installed
command -v python3 >/dev/null 2>&1 || { echo "❌ Python3 is required but not installed. Aborting." >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "❌ Node.js is required but not installed. Aborting." >&2; exit 1; }

# Create Python virtual environment for backend
echo "🔧 Setting up backend environment..."
cd backend
if [ ! -d "venv" ]; then
    python3 -m venv venv
fi
source venv/bin/activate
pip install -r requirements.txt

# Start backend service in background
echo "🚀 Starting backend service on port 8000..."
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

# Install frontend dependencies if needed
echo "🔧 Setting up frontend..."
cd frontend
if [ ! -d "node_modules" ]; then
    npm install
fi

# Start frontend development server
echo "🚀 Starting frontend development server on port 5173..."
npm run dev &
FRONTEND_PID=$!
cd ..

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 5

# Check if services are running
echo "🔍 Checking service health..."

# Check backend
if curl -f http://localhost:8000/health > /dev/null 2>&1; then
    echo "✅ Backend service is running on http://localhost:8000"
else
    echo "❌ Backend service failed to start"
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
    exit 1
fi

# Check frontend (just check if port is open)
if nc -z localhost 5173 > /dev/null 2>&1; then
    echo "✅ Frontend service is running on http://localhost:5173"
else
    echo "❌ Frontend service failed to start"
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
    exit 1
fi

echo ""
echo "🎉 MVP4 Development Environment is ready!"
echo ""
echo "📍 Services:"
echo "   Frontend: http://localhost:5173"
echo "   Backend API: http://localhost:8000"
echo "   API Docs: http://localhost:8000/docs"
echo ""
echo "🛑 To stop services: ./stop.sh"
echo ""
echo "PIDs: Backend=$BACKEND_PID Frontend=$FRONTEND_PID"
echo "🚚 Happy developing!"

# Wait for user to stop
wait
