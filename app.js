document.addEventListener('DOMContentLoaded', () => {
    // Referencias a elementos del DOM
    const chatContainer = document.getElementById('chat-container');
    const messageInput = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    const micBtn = document.getElementById('mic-btn');
    const recordingIndicator = document.getElementById('recording-indicator');
    const ttsToggleBtn = document.getElementById('tts-toggle-btn');
    const clearChatBtn = document.getElementById('clear-chat-btn');
    const newChatBtn = document.getElementById('new-chat-btn');

    // Configuración de TTS
    let tisEnabled = true;
    let synth = window.speechSynthesis;
    let voice = null;

    // Intentar cargar las voces (algunos navegadores las cargan asíncronamente)
    function loadVoices() {
        const voices = synth.getVoices();
        // Buscar una voz en español por defecto, si no, usar la primera
        voice = voices.find(v => v.lang.startsWith('es')) || voices[0];
    }

    if (synth !== undefined) {
        if (synth.onvoiceschanged !== undefined) {
            synth.onvoiceschanged = loadVoices;
        }
        loadVoices();
    } else {
        ttsToggleBtn.style.display = 'none';
        console.warn('Text-to-Speech no está soportado en este navegador.');
    }

    // Manejar el toggle
    ttsToggleBtn.addEventListener('click', () => {
        tisEnabled = !tisEnabled;
        const icon = ttsToggleBtn.querySelector('i');
        if (tisEnabled) {
            icon.className = 'fa-solid fa-volume-high';
            ttsToggleBtn.style.color = 'var(--text-color)';
        } else {
            icon.className = 'fa-solid fa-volume-xmark';
            ttsToggleBtn.style.color = 'var(--danger-color)';
            if (synth.speaking) {
                synth.cancel();
            }
        }
    });

    // Función para hablar
    function speakText(text) {
        if (!tisEnabled || !synth) return;

        // Detener discurso anterior si hay alguno
        if (synth.speaking) {
            synth.cancel();
        }

        // Limpiar el texto de asteriscos, emojis y markdown simple para que suene mejor
        let cleanText = text
            .replace(/\*/g, '')
            .replace(/_/g, '')
            .replace(/#/g, '')
            .replace(/`/g, '')
            .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // enlaces
            .trim();

        if (!cleanText) return;

        const utterThis = new SpeechSynthesisUtterance(cleanText);
        if (voice) {
            utterThis.voice = voice;
        }
        utterThis.rate = 1.0;
        utterThis.pitch = 1.0;

        synth.speak(utterThis);
    }

    // Modal Configuration
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings');
    const saveSettingsBtn = document.getElementById('save-settings');
    const apiUrlInput = document.getElementById('api-url');
    const systemPromptInput = document.getElementById('system-prompt');

    // Configuración inicial (Cargar de localStorage si existe)
    let API_URL = localStorage.getItem('openclaw_api_url') || 'http://localhost:3000/api/chat';
    let SYSTEM_PROMPT = localStorage.getItem('openclaw_system_prompt') || '';

    apiUrlInput.value = API_URL;
    systemPromptInput.value = SYSTEM_PROMPT;

    // Configuración de Web Speech API
    let recognition = null;
    let isRecording = false;

    if ('webkitSpeechRecognition' in window) {
        // eslint-disable-next-line no-undef
        recognition = new webkitSpeechRecognition();
        recognition.continuous = false; // Parar cuando el usuario deja de hablar
        recognition.interimResults = true; // Mostrar resultados parciales
        recognition.lang = 'es-ES'; // Idioma por defecto (Español)

        recognition.onstart = () => {
            isRecording = true;
            micBtn.classList.add('recording');
            recordingIndicator.classList.remove('hidden');
            messageInput.placeholder = "Escuchando...";
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }

            // Actualizar el valor actual combinando lo que ya habia o reemplazándolo
            if (finalTranscript) {
                messageInput.value = messageInput.value + (messageInput.value ? ' ' : '') + finalTranscript;
            } else if (interimTranscript) {
                // Mostramos el texto parcial, pero una aproximación sería solo reemplazar todo el temporal
                // Por simplicidad, solo inyectamos cuando es final. (Opcionalmente podemos reemplazar el input temporal).
            }

            updateSendButtonState();
            autoResizeTextarea();
        };

        recognition.onerror = (event) => {
            console.error('Error de reconocimiento de voz:', event.error);
            stopRecording();
            if (event.error === 'not-allowed') {
                addMessageToChat('Sistema: Has denegado el acceso al micrófono. Por favor, permítelo en tu navegador para usar la voz.', 'system-msg');
            }
        };

        recognition.onend = () => {
            stopRecording();
            if (messageInput.value.trim() !== '') {
                sendMessage();
            }
        };
    } else {
        micBtn.style.display = 'none'; // Navegador no soportado
        console.warn('Web Speech API no está soportada en este navegador.');
    }

    function toggleRecording() {
        if (!recognition) return;

        if (isRecording) {
            recognition.stop();
        } else {
            // Intentar empezar a grabar
            try {
                recognition.start();
            } catch (e) {
                console.error("No se pudo iniciar el reconocimiento:", e);
            }
        }
    }

    function stopRecording() {
        isRecording = false;
        micBtn.classList.remove('recording');
        recordingIndicator.classList.add('hidden');
        messageInput.placeholder = "Escribe o dicta tu mensaje...";

        // Si hay texto, podrías querer enviarlo automáticamente o dejar que el usuario presione Enviar
        // Para más control, lo dejamos en la caja de texto.
        messageInput.focus();
    }

    // Modal Events
    settingsBtn.addEventListener('click', () => {
        settingsModal.classList.remove('hidden');
    });

    closeSettingsBtn.addEventListener('click', () => {
        settingsModal.classList.add('hidden');
    });

    saveSettingsBtn.addEventListener('click', () => {
        API_URL = apiUrlInput.value.trim();
        SYSTEM_PROMPT = systemPromptInput.value.trim();

        localStorage.setItem('openclaw_api_url', API_URL);
        localStorage.setItem('openclaw_system_prompt', SYSTEM_PROMPT);

        settingsModal.classList.add('hidden');
        addMessageToChat('Configuración guardada.', 'system-msg');
    });

    // Chat Events
    clearChatBtn.addEventListener('click', () => {
        // Limpiar área de chat excepto el mensaje inicial del sistema
        chatContainer.innerHTML = '';
        messageHistory = [];
        addMessageToChat('Hola, soy OpenClaw. Puedes escribirme o usar el botón de micrófono para hablarme. 👋', 'system-msg');
    });

    newChatBtn.addEventListener('click', () => {
        // Enviar el comando /new a openclaw de fondo sin mostrarlo en la UI como mensaje normal
        // o podemos simplemente simular que el usuario lo escribió.
        messageInput.value = '/new';
        sendMessage();
    });

    micBtn.addEventListener('click', toggleRecording);

    messageInput.addEventListener('input', () => {
        updateSendButtonState();
        autoResizeTextarea();
    });

    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    sendBtn.addEventListener('click', sendMessage);

    // Helpers
    function updateSendButtonState() {
        sendBtn.disabled = messageInput.value.trim() === '';
    }

    function autoResizeTextarea() {
        messageInput.style.height = 'auto';
        messageInput.style.height = (messageInput.scrollHeight) + 'px';
        if (messageInput.value === '') {
            messageInput.style.height = 'auto';
        }
    }

    function addMessageToChat(text, className, responseTimeStr = null) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${className}`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'msg-content';

        // Simple parse to allow some basic HTML/line breaks (Very basic security, ideally use marked.js for markdown)
        const safeText = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n/g, "<br>");

        contentDiv.innerHTML = safeText;
        msgDiv.appendChild(contentDiv);

        // Add response time indicator if provided
        if (responseTimeStr) {
            const timeDiv = document.createElement('div');
            timeDiv.className = 'response-time';
            timeDiv.textContent = `⏱️ ${responseTimeStr}`;
            msgDiv.appendChild(timeDiv);
        }

        chatContainer.appendChild(msgDiv);
        scrollToBottom();
    }

    function addTypingIndicator() {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message system-msg typing-msg`;
        msgDiv.id = 'typing-indicator-msg';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'msg-content typing-indicator';

        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('div');
            dot.className = 'typing-dot';
            contentDiv.appendChild(dot);
        }

        msgDiv.appendChild(contentDiv);
        chatContainer.appendChild(msgDiv);
        scrollToBottom();
    }

    function removeTypingIndicator() {
        const indicator = document.getElementById('typing-indicator-msg');
        if (indicator) {
            indicator.remove();
        }
    }

    function scrollToBottom() {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    // Historial de mensajes en memoria (opcional para mandar contexto a OpenClaw)
    let messageHistory = [];

    async function sendMessage() {
        const text = messageInput.value.trim();
        if (!text) return;

        // Limpiar input y parar grabación si estaba activa
        if (isRecording) {
            stopRecording();
        }

        messageInput.value = '';
        messageInput.style.height = 'auto';
        updateSendButtonState();

        // Agregar mensaje del usuario
        addMessageToChat(text, 'user-msg');

        // Formatear payload para la API tipo OpenAI/OpenClaw
        let messages = [];
        if (SYSTEM_PROMPT) {
            messages.push({ role: 'system', content: SYSTEM_PROMPT });
        }

        // Agregar contexto de historial si es necesario (limitamos a los últimos 10)
        messages = [...messages, ...messageHistory.slice(-10), { role: 'user', content: text }];

        addTypingIndicator();

        const startTime = Date.now();

        try {
            console.log(`Enviando a: ${API_URL}`);
            // NOTA: Reemplazar el payload dependiendo de lo que OpenClaw local exija.
            // La mayoría de agentes locales usan endpoints compatibles con OpenAI
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    // 'Authorization': 'Bearer local-token' // Si fuera necesario
                },
                body: JSON.stringify({
                    model: 'openclaw', // o el modelo local que uses
                    messages: messages,
                    stream: false // Para esta v1 no usaremos stream
                })
            });

            const endTime = Date.now();
            const timeTakenMs = endTime - startTime;
            const timeTakenSecStr = (timeTakenMs / 1000).toFixed(1) + "s";

            removeTypingIndicator();

            if (!response.ok) {
                // Generar un error si la API no está disponible
                throw new Error(`Error HTTP: ${response.status}`);
            }

            const data = await response.json();

            // Suponiendo formato estándar: data.choices[0].message.content
            // o si responde directamente con un objeto específico. Adaptar aquí.
            let botText = "No pude entender la respuesta.";
            if (data.choices && data.choices[0] && data.choices[0].message) {
                botText = data.choices[0].message.content;
            } else if (data.response) {
                // Algunos endpoints devuelven { response: "texto" }
                botText = data.response;
            } else {
                botText = JSON.stringify(data);
            }

            addMessageToChat(botText, 'system-msg', timeTakenSecStr);

            // Hablar la respuesta si TTS está activado
            speakText(botText);

            // Guardar contexto
            messageHistory.push({ role: 'user', content: text });
            messageHistory.push({ role: 'assistant', content: botText });

        } catch (error) {
            removeTypingIndicator();
            console.error("Error contactando a OpenClaw:", error);
            addMessageToChat(`❌ No se pudo conectar a OpenClaw. Verifica que el endpoint [${API_URL}] sea correcto y que el servidor esté activo.\nError: ${error.message}`, 'system-msg');
        }
    }

    // Inicializar estado del botón
    updateSendButtonState();
});
