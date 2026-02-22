#!/bin/bash

echo "Iniciando servidores de OpenClaw Voice UI..."

# Iniciar backend (Node.js API proxy)
node server.js > backend.log 2>&1 &
BACKEND_PID=$!
echo "✅ Backend (Node.js) iniciado en el puerto 3000 con PID: $BACKEND_PID"

# Iniciar frontend (Python HTTP server)
python3 -m http.server 8080 > frontend.log 2>&1 &
FRONTEND_PID=$!
echo "✅ Frontend (HTML/JS) iniciado en el puerto 8080 con PID: $FRONTEND_PID"

# Guardar los PIDs en un archivo para poder detenerlos luego
echo $BACKEND_PID > .server_pids
echo $FRONTEND_PID >> .server_pids

echo "\n🚀 ¡Todo listo!"
echo "➡️  Abre tu navegador en: http://localhost:8080"
echo "Para detener los servidores en cualquier momento, ejecuta: ./stop.sh"
