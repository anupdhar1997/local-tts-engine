const express = require('express');
const sherpa = require('sherpa-onnx-node');
const cors = require('cors'); // <--- 1. Import CORS

const app = express();
app.use(cors()); // <--- 2. Enable CORS
app.use(express.json());

// 1. Initialize Engine
const modelDir = './kokoro-en-v0_19';
const config = {
    model: {
        kokoro: {
            model: `${modelDir}/model.onnx`,
            voices: `${modelDir}/voices.bin`,
            tokens: `${modelDir}/tokens.txt`,
            dataDir: `${modelDir}/espeak-ng-data`,
        },
        numThreads: 4,
        debug: 0,
        provider: 'cpu',
    }
};

console.log("Loading model into memory...");
const tts = new sherpa.OfflineTts(config);

// 2. Define the Streaming Route
app.post('/stream-tts', async (req, res) => {
    const { text } = req.body;
    if (!text) return res.status(400).send("Text is required");

    const chunkText = (text) => {
        let rawSentences = text.split(/(?<=[.?!;\n])\s+/);
        let result = [];
        for (let s of rawSentences) {
            s = s.trim();
            if (!s) continue;
            if (s.length > 200) {
                let parts = s.split(/(?<=[,])\s+/);
                result.push(...parts.filter(p => p.trim().length > 0));
            } else {
                result.push(s);
            }
        }
        return result;
    };
    const sentences = chunkText(text);

    // Ensure the very first chunk is ≤300 chars so it generates fast
    // and the client gets audio immediately while the rest is still being generated.
    const FIRST_CHUNK_MAX = 300;
    if (sentences.length > 0 && sentences[0].length > FIRST_CHUNK_MAX) {
        const first = sentences[0];
        // Split at last word boundary before 300 chars
        const cutAt = first.lastIndexOf(' ', FIRST_CHUNK_MAX);
        const splitPoint = cutAt > 0 ? cutAt : FIRST_CHUNK_MAX;
        sentences.splice(0, 1, first.slice(0, splitPoint).trim(), first.slice(splitPoint).trim());
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Transfer-Encoding', 'chunked');

    console.log(`\nIncoming request: Streaming ${sentences.length} chunks...`);

    let isCancelled = false;
    res.on('close', () => {
        if (!res.writableEnded) {
            isCancelled = true;
        }
    });

    for (const sentence of sentences) {
        if (isCancelled) {
            console.log(" -> Client disconnected. Stopping stream generation.");
            break;
        }
        console.log(` -> Generating chunk: "${sentence}"`);
        const audio = tts.generate({ text: sentence, sid: 0, speed: 1.0 });
        const buffer = Buffer.from(audio.samples.buffer, audio.samples.byteOffset, audio.samples.byteLength);
        
        // Write a 4-byte little-endian header with the size of this audio chunk
        const sizeBuffer = Buffer.alloc(4);
        sizeBuffer.writeUInt32LE(buffer.length, 0);
        res.write(sizeBuffer);
        
        res.write(buffer);
        // Yield the event loop to allow Node to flush the chunk to the network!
        await new Promise(resolve => setTimeout(resolve, 0));
    }

    if (!isCancelled) {
        console.log("Streaming complete.");
        res.end();
    }
});

// 3. Start the Server (with error catching)
const PORT = 3001;
// Listen on '0.0.0.0' so it accepts connections from your mobile phone on the WiFi network!
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n✅ Streaming TTS server successfully running on http://192.168.1.15:${PORT}`);
    console.log(`⏳ Waiting for requests... (The terminal should stay locked here. Press Ctrl+C to stop)`);
});

server.on('error', (err) => {
    console.error("\n❌ CRITICAL ERROR: Failed to start server!");
    console.error(err.message);
});