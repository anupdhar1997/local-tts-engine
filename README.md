# Local TTS Engine Backend

This is the backend component of the Local TTS Engine project. It is a low-latency, streaming Node.js Express server that uses `sherpa-onnx-node` and the Kokoro ONNX model to generate speech entirely locally.

## ⚡ Features

- **100% Local Inference**: Uses the high-quality Kokoro ONNX model (`kokoro-en-v0_19`). No API keys, subscriptions, or internet connection required.
- **Ultra-Low Latency Streaming**: The server chunks incoming text and streams the generated audio back to the client immediately using HTTP Chunked Transfer Encoding.
- **Smart Text Chunking**: Intelligently groups short sentences to ensure the first audio chunk is generated quickly (~300 characters), preventing playback delays while ensuring uninterrupted subsequent streaming.
- **Robust Connection Handling**: Handles client disconnections gracefully to halt generation and save CPU resources.

## 🛠️ Prerequisites

- **Node.js**: v18 or higher recommended.
- **Kokoro Model**: You must download and extract the `kokoro-en-v0_19` model into the root directory before running the server.
  
  Run the following commands in your terminal:
  ```bash
  # 1. Download the model archive
  curl -L -O https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-en-v0_19.tar.bz2

  # 2. Extract it
  tar -xvf kokoro-en-v0_19.tar.bz2

  # 3. (Optional) Delete the archive to save space
  rm kokoro-en-v0_19.tar.bz2
  ```

## 🚀 Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start the Streaming Server**:
   ```bash
   node server.js
   ```
   *The server will start on port `3001` and listen on all network interfaces (`0.0.0.0`), making it accessible from other devices on your local network.*

## 📡 API Reference

### `POST /stream-tts`
Streams generated audio chunks for the provided text.

**Request Body (JSON):**
```json
{
  "text": "Your long text to be spoken goes here. It will be smartly chunked and streamed back as audio."
}
```

**Response:**
Returns `application/octet-stream` with chunked transfer encoding. Each binary chunk is prefixed with a 4-byte little-endian header indicating the size of the following audio data.

## 📄 License
ISC License
