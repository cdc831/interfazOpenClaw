const http = require('http');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 3000;
const VOICE = "Mónica"; // Configurado según preferencia

// Helper function to execute OpenClaw and get text response
function getOpenClawResponse(userText, callback) {
    // Extremely simple escaping to protect against basic shell injection.
    const safeText = userText.replace(/'/g, "'\\''");

    // Execute the OpenClaw CLI
    const command = `/opt/homebrew/bin/openclaw agent --agent main --message '${safeText}'`;
    console.log(`Executing: ${command}`);

    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error(`Error executing command: ${error.message}`);
            callback(error, null);
            return;
        }

        // Clean ANSI codes
        const cleanOutput = stdout.replace(/\x1B\[[0-9;]*[mK]/g, '').trim();

        // Remove OpenClaw banner/logs if present
        const lines = cleanOutput.split('\n');
        const cleanLines = lines.filter(line =>
            !line.includes('OpenClaw') &&
            !line.includes('◇') &&
            !line.includes('│')
        ).join('\n').trim();

        const finalResponse = cleanLines.length > 0 ? cleanLines : cleanOutput;
        callback(null, finalResponse);
    });
}

const server = http.createServer((req, res) => {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // Endpoint 1: Standard Chat (JSON -> JSON)
    if (req.method === 'POST' && req.url === '/api/chat') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const messages = data.messages || [];
                const lastUserMessage = messages.filter(m => m.role === 'user').pop();

                if (!lastUserMessage || !lastUserMessage.content || lastUserMessage.content.trim() === '') {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ response: "(No se detectó ningún mensaje de voz)" }));
                    return;
                }

                getOpenClawResponse(lastUserMessage.content, (err, responseText) => {
                    if (err) {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: "Error interno" }));
                    } else {
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ response: responseText }));
                    }
                });
            } catch (e) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'Invalid JSON' }));
            }
        });
    }
    // Endpoint 2: Voice Chat (JSON -> Audio)
    else if (req.method === 'POST' && req.url === '/api/voice-chat') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            try {
                // Supports raw text in body OR json { "text": "..." }
                let userText = body;
                try {
                    const json = JSON.parse(body);
                    if (json.text) userText = json.text;
                } catch (e) {
                    // Not JSON, treat as raw text
                }

                if (!userText || userText.trim().length === 0) {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ response: "(No se detectó ningún mensaje de voz)" }));
                    return;
                }

                console.log(`Voice request: ${userText}`);

                getOpenClawResponse(userText, (err, responseText) => {
                    if (err) {
                        res.writeHead(500);
                        res.end('Error getting response');
                        return;
                    }

                    // Generate Audio File using 'say'
                    const tempFile = path.join(os.tmpdir(), `response_${Date.now()}.m4a`);
                    // Escape quotes for shell
                    const safeResponse = responseText.replace(/"/g, '\\"');
                    const sayCommand = `say -v "${VOICE}" -o "${tempFile}" --data-format=aac "${safeResponse}"`;

                    console.log(`Generating audio: ${sayCommand}`);

                    exec(sayCommand, (sayErr) => {
                        if (sayErr) {
                            console.error('TTS Error:', sayErr);
                            res.writeHead(500);
                            res.end('TTS Generation Failed');
                            return;
                        }

                        // Stream audio back
                        fs.stat(tempFile, (statErr, stats) => {
                            if (statErr) {
                                res.writeHead(500);
                                res.end('Audio file missing');
                                return;
                            }

                            res.writeHead(200, {
                                'Content-Type': 'audio/mp4',
                                'Content-Length': stats.size
                            });

                            const readStream = fs.createReadStream(tempFile);
                            readStream.pipe(res);

                            // Cleanup after sending
                            readStream.on('close', () => {
                                fs.unlink(tempFile, () => { });
                            });
                        });
                    });
                });

            } catch (e) {
                res.writeHead(500);
                res.end('Server Error');
            }
        });
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

server.listen(PORT, () => {
    console.log(`OpenClaw API proxy running at http://localhost:${PORT}`);
    console.log(`- Chat: POST /api/chat`);
    console.log(`- Voice: POST /api/voice-chat`);
});
