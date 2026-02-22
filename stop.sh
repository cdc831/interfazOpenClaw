#!/bin/bash

if [ -f .server_pids ]; then
    echo "Deteniendo servidores..."
    
    # Leer archivo linea por linea y matar los procesos
    while read PID; do
        if kill -0 $PID 2>/dev/null; then
            kill $PID
            echo "🛑 Proceso $PID detenido."
        else
            echo "⚠️  El proceso $PID ya estaba detenido o no existe."
        fi
    done < .server_pids
    
    # Borrar el archivo de PIDs y los logs generados
    rm -f .server_pids
    rm -f backend.log
    rm -f frontend.log
    echo "✅ Todos los servidores han sido detenidos y los archivos .log limpiados correctamente."
else
    echo "ℹ️  No se encontró el archivo de PIDs. Pareciera que los servidores no están corriendo mediante start.sh."
    echo "Si los iniciaste manualmente, cierra sus respectivas terminales (Ctrl+C)."
fi
