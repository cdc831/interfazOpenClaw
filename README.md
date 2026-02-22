# OpenClaw Voice UI

Una interfaz web moderna y liviana diseñada para interactuar con el agente local de **OpenClaw**. 
Ofrece una experiencia fluida de chat conversacional, entrada por voz (dictado), síntesis de voz (Text-to-Speech) y soporte para ejecutarse sin *Timeouts* desde Atajos de iOS mediante SSH.

![OpenClaw UI Preview](https://via.placeholder.com/800x400.png?text=OpenClaw+Voice+Interface)

## ✨ Características Principales
- **Diseño Glassmorphism Premium:** Interfaz oscura, elegante, con animaciones sutiles.
- **Dictado por Voz Integrado:** Usa la Web Speech API para convertir tu voz a texto en tiempo real.
- **Narrador de Respuestas:** El navegador lee automáticamente las respuestas de OpenClaw.
- **Proxy Backend a Medida:** Un servidor Node.js que puentea la interfaz web directamente con la CLI nativa de OpenClaw.
- **Latencia Visible:** Indicador minimalista del tiempo de respuesta del modelo bajo cada mensaje.
- **Botones de Control:** Limpia el chat local o reinicia el contexto del agente (`/new`) con un solo clic.
- **Compatibilidad con iOS Shortcuts:** Endpoints especiales para recibir audio en bruto y enviar dictados desde el ecosistema Apple.

---

## 🏗 Arquitectura del Sistema
Este proyecto está dividido en dos partes principales que deben estar corriendo juntas:

1. **El Frontend (Puerto 8080):** Servidor HTTP estático (vía Python) que aloja los archivos `HTML`, `CSS` y `JS`. Es puramente visual.
2. **El Backend (Puerto 3000):** Proxy basado en Node.js (`server.js`) que recibe los mensajes y ejecuta comandos `openclaw agent` directamente en la terminal, limpiando el texto antes de devolver la respuesta.

---

## 🚀 Requisitos Previos
Para que este proyecto funcione en tu equipo, asegúrate de tener instalado:
- **Node.js**: (Recomendado v18 o superior)
- **Python 3**: (Para servir el frontend de forma estática)
- **OpenClaw CLI**: Debes tener OpenClaw instalado previamente y funcionando en tu equipo local (`/opt/homebrew/bin/openclaw`).

---

## ⚙️ Cómo Iniciar y Detener

Se han creado dos *scripts* bash para automatizar completamente el encendido de ambos servidores en segundo plano y el apagado limpio usando sus *PIDs*.

### Encender
Abre tu terminal en la carpeta del proyecto y ejecuta:
```bash
./start.sh
```
Ambos servidores quedarán corriendo de fondo y podrás acceder a la aplicación web ingresando a:
👉 [http://localhost:8080](http://localhost:8080)

### Apagar
Cuando termines de usar el asistente, vuelve a la carpeta de este código en tu terminal y ejecuta:
```bash
./stop.sh
```
Esto matará los procesos y limpiará automáticamente los archivos de registro (`.log`) para no consumir almacenamiento.

---

## 📱 Acceder desde otros Dispositivos
Puedes usar la interfaz web en cualquier computadora, tablet o teléfono que esté en **tu misma red Wi-Fi**.

1. Obtén la IP local de la computadora donde corren los scripts. 
2. Ingresa en tu dispositivo remoto a: `http://TU_IP:8080`
3. ⚠️ **Importante:** Ve a los ajustes del engranaje ⚙️ de la web en tu dispositivo remoto y cambia la "URL de OpenClaw API" de `localhost` hacia la IP real de tu máquina (ej: `http://192.168.1.15:3000/api/chat`).

---

## 🤖 Integración con Atajos de Apple (iOS Shortcuts)
Debido a que OpenClaw puede demorar más de los 15 segundos permitidos por el límite HTTP en la app Atajos del iPhone, se puede utilizar un puente SSH.

**Configurar en el Atajo:**
1. Habilita "Sesión remota" (SSH) en la Mac principal.
2. **Acción 1:** "Dictar texto".
3. **Acción 2:** "Ejecutar script mediante SSH" apuntando a la IP de la Mac principal.
   - Pega este comando, que pasará la voz al Node.js y devolverá el texto limpio:
   ```bash
   TEXTO=$(cat)
   curl -s -X POST http://localhost:3000/api/chat \
   -H "Content-Type: application/json" \
   -d "{\"messages\":[{\"role\":\"user\",\"content\":\"$TEXTO\"}]}" \
   | grep -o '"response":"[^"]*"' | sed 's/"response":"//' | sed 's/"//'
   ```
4. **Acción 3:** Usar "Leer texto con Voz" con el resultado del script. 

¡Esto permite dictar al iPhone en toda la casa y recibir la respuesta instantáneamente de tu agente local!
