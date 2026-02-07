# Local AI Inference Demo

A minimal local LLM inference demo that showcases local inference understanding, SDK/integration skills, and performance awareness using Ollama.

## What This Proves

- **Local Inference Understanding**: Direct integration with Ollama's API, no cloud dependencies
- **SDK/Integration Mindset**: Clean Node.js backend that communicates with Ollama via HTTP streaming
- **Performance Awareness**: Real-time streaming with TTFT (Time-To-First-Token) metrics, request cancellation, and efficient token rendering

## Tech Stack

| Layer | Technology | Justification |
|-------|------------|---------------|
| Backend | **Express** | Mature ecosystem, well-tested helmet/CORS middleware, simpler middleware chaining for demos |
| Frontend | **Vite React** | Fastest dev server startup, no SSR needed for this demo, minimal bundle size |
| Streaming | **SSE** | Native browser support via ReadableStream, perfect for one-way LLM token streaming |
| Inference | **Ollama** | Local LLM inference, no cloud APIs, runs on your machine |
| Language | **TypeScript** | Type safety for both frontend and backend |

## Prerequisites

1. **Node.js 18+**
   ```bash
   node --version  # Should be v18.0.0 or higher
   ```

2. **Ollama** - Install from [ollama.ai](https://ollama.ai)
   ```bash
   # macOS
   brew install ollama

   # Linux
   curl -fsSL https://ollama.ai/install.sh | sh
   ```

3. **Pull a model** (first run only)
   ```bash
   # Recommended for most machines (3B parameters, ~2GB)
   ollama pull llama3.2:3b

   # For machines with more RAM/GPU
   ollama pull llama3.1:8b
   ```

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url>
cd local-ai-inference-demo
npm install

# 2. Start Ollama (in a separate terminal)
ollama serve

# 3. Start the development servers
npm run dev
```

This starts both the backend (http://localhost:3001) and frontend (http://localhost:5173) concurrently.

## Project Structure

```
local-ai-inference-demo/
├── apps/
│   ├── server/           # Express backend
│   │   └── src/
│   │       ├── index.ts      # Entry point, middleware setup
│   │       ├── config.ts     # Environment configuration
│   │       ├── routes.ts     # API endpoints
│   │       ├── ollama.ts     # Ollama client with streaming
│   │       └── validation.ts # Zod request validation
│   └── web/              # Vite React frontend
│       └── src/
│           ├── App.tsx       # Main application
│           ├── api.ts        # API client with streaming
│           ├── components/   # React components
│           └── hooks/        # Custom hooks
├── package.json          # Workspace root
└── tsconfig.base.json    # Shared TypeScript config
```

## API Endpoints

### `GET /api/health`
Check server and Ollama status.

```bash
curl http://localhost:3001/api/health
```

Response:
```json
{
  "server": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "ollama": {
    "ok": true,
    "message": "Ollama is running",
    "models": ["llama3.2:3b", "llama3.1:8b"]
  },
  "config": {
    "ollamaHost": "http://localhost:11434",
    "defaultModel": "llama3.2:3b"
  }
}
```

### `POST /api/chat`
Stream a chat response from the LLM.

```bash
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Hello, world!"}'
```

Request body:
```json
{
  "prompt": "Your question here",
  "model": "llama3.2:3b"  // optional, uses default if omitted
}
```

Response (SSE stream):
```
data: {"type":"token","content":"Hello"}
data: {"type":"token","content":" there"}
data: {"type":"done","metrics":{"ttft":245,"totalTime":1523,"tokenCount":42}}
```

## Configuration

Environment variables (create `.env` in `apps/server/`):

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Server port |
| `OLLAMA_HOST` | `http://localhost:11434` | Ollama API URL |
| `OLLAMA_MODEL` | `llama3.2:3b` | Default model |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | CORS origins (comma-separated) |
| `ALLOW_REMOTE_OLLAMA` | `false` | Allow non-local Ollama hosts |

## Features

### Frontend
- Prompt input with Enter to send (Shift+Enter for newline)
- Streaming token display without jank
- Example prompts for quick testing
- Model selector (when multiple models available)
- Stop button to cancel generation
- Copy-to-clipboard for responses
- Clear conversation button
- Responsive design

### Backend
- SSE streaming from Ollama to browser
- Request validation with Zod
- Rate limiting (30 requests/minute)
- Security headers via Helmet
- CORS restricted to local origins
- Clean request cancellation
- Performance metrics (TTFT, total time, token count)

### Metrics
- **TTFT**: Time to first token (measures model load + initial inference)
- **Total Time**: Complete response time
- **Token Count**: Number of tokens generated
- **Speed**: Tokens per second

## Common Issues & Fixes

### "Server unavailable" / ECONNREFUSED
```bash
# Ensure the server is running
npm run dev

# Or run just the server
npm run server:dev
```

### "Ollama not running"
```bash
# Start Ollama service
ollama serve

# Verify it's running
curl http://localhost:11434/api/tags
```

### "Model not found"
```bash
# Pull the model first
ollama pull llama3.2:3b

# List available models
ollama list
```

### Slow first response
The first request loads the model into memory. Subsequent requests are faster. TTFT metric shows this latency.

### Rate limited
Default limit is 30 requests/minute. Wait or adjust `rateLimit.max` in `apps/server/src/config.ts`.

## Security Notes

This demo implements a security baseline appropriate for local development:

| Measure | Implementation |
|---------|----------------|
| **CORS** | Locked to localhost origins only |
| **Body Size** | Max 50KB request body |
| **Input Validation** | Zod schema validation, max 10K char prompts |
| **Rate Limiting** | 30 requests/minute per IP |
| **Headers** | Helmet for security headers |
| **Model Allowlist** | Regex patterns prevent injection |
| **SSRF Protection** | OLLAMA_HOST restricted to local addresses by default |
| **No Logging** | Prompts/responses not logged or stored |

**Production Warning**: This demo is designed for local development. For production:
- Add authentication/authorization
- Use HTTPS
- Implement proper logging (without sensitive data)
- Add input sanitization for the response display
- Consider token-based rate limiting

## Performance Notes

- **Streaming**: Tokens appear as they're generated, improving perceived performance
- **Cancellation**: Stop button aborts upstream request, freeing resources
- **Model Selection**: Smaller models (3B) are faster than larger ones (8B+)
- **First Request**: Cold start includes model loading (~2-5s for 3B model)
- **Memory**: Ollama keeps models loaded for ~5 minutes after last request

## Scripts

```bash
# Development (runs both server and web)
npm run dev

# Run server only
npm run server:dev

# Run web only
npm run web:dev

# Build both
npm run build

# Type check
npm run typecheck

# Lint
npm run lint
```

## Dependencies

**Server** (apps/server):
- `express` - Web framework
- `cors` - CORS middleware
- `helmet` - Security headers
- `express-rate-limit` - Rate limiting
- `zod` - Schema validation

**Web** (apps/web):
- `react` - UI framework
- `react-dom` - React DOM renderer
- `vite` - Build tool

All dependencies are minimal and justified for their specific purpose. No heavy UI libraries.

## Manual Test Checklist

1. [ ] Start Ollama: `ollama serve`
2. [ ] Start dev servers: `npm run dev`
3. [ ] Open http://localhost:5173
4. [ ] Verify "Connected" status shows
5. [ ] Type a prompt and click Send
6. [ ] Verify tokens stream in real-time
7. [ ] Verify metrics display after completion
8. [ ] Click Stop during generation - verify it stops
9. [ ] Copy response to clipboard
10. [ ] Try an example prompt
11. [ ] Stop Ollama and verify error state appears

## License

MIT
