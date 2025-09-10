#!/bin/bash

# MVP4 Stop Script
# Stops all MVP4 services cleanly

echo "🛑 Stopping MVP4 Last Mile Delivery Optimization System..."

# Stop and remove backend container
if docker ps -q -f name=mvp4-backend > /dev/null; then
    echo "🔄 Stopping backend service..."
    docker stop mvp4-backend
    docker rm mvp4-backend
    echo "✅ Backend service stopped"
else
    echo "ℹ️  Backend service was not running"
fi

# Find and kill frontend processes
FRONTEND_PIDS=$(ps aux | grep -E "(vite|npm run dev)" | grep -v grep | awk '{print $2}')
if [ ! -z "$FRONTEND_PIDS" ]; then
    echo "🔄 Stopping frontend service..."
    echo $FRONTEND_PIDS | xargs kill -9
    echo "✅ Frontend service stopped"
else
    echo "ℹ️  Frontend service was not running"
fi

# Clean up any remaining node processes on port 5173
FRONTEND_PORT_PID=$(lsof -ti:5173)
if [ ! -z "$FRONTEND_PORT_PID" ]; then
    echo "🔄 Cleaning up processes on port 5173..."
    kill -9 $FRONTEND_PORT_PID
    echo "✅ Port 5173 cleaned up"
fi

# Clean up any remaining python processes on port 8000
BACKEND_PORT_PID=$(lsof -ti:8000)
if [ ! -z "$BACKEND_PORT_PID" ]; then
    echo "🔄 Cleaning up processes on port 8000..."
    kill -9 $BACKEND_PORT_PID
    echo "✅ Port 8000 cleaned up"
fi

echo ""
echo "🎉 MVP4 services stopped successfully!"
echo ""
echo "To restart: ./deploy.sh"
