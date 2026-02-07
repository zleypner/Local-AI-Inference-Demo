# Local AI Inference Demo - Complete Codebase

This document contains the complete source code for the Local AI Inference Demo project. It's designed to provide full context to LLMs for code understanding, modifications, and assistance.

## Table of Contents

1. [Project Overview](#project-overview)
2. [Root Configuration](#root-configuration)
3. [Server Application](#server-application)
4. [Web Application](#web-application)
5. [Project Structure](#project-structure)

---

## Project Overview

A minimal local LLM inference demo that showcases:
- **Local Inference Understanding**: Direct integration with Ollama's API
- **SDK/Integration Mindset**: Clean Node.js backend with HTTP streaming
- **Performance Awareness**: Real-time streaming with TTFT metrics

**Tech Stack:**
- Backend: Express + TypeScript
- Frontend: Vite React + TypeScript
- Streaming: SSE (Server-Sent Events)
- Inference: Ollama (local LLM)

---

## Root Configuration

### package.json
```json
{
  "name": "local-ai-inference-demo",
  "version": "1.0.0",
  "private": true,
  "description": "Minimal local LLM inference demo using Ollama",
  "workspaces": [
    "apps/*"
  ],
  "scripts": {
    "dev": "concurrently -n server,web -c blue,green \"npm run dev -w @local-ai/server\" \"npm run dev -w @local-ai/web\"",
    "build": "npm run build -w @local-ai/server && npm run build -w @local-ai/web",
    "lint": "npm run lint -w @local-ai/server && npm run lint -w @local-ai/web",
    "typecheck": "npm run typecheck -w @local-ai/server && npm run typecheck -w @local-ai/web",
    "server:dev": "npm run dev -w @local-ai/server",
    "web:dev": "npm run dev -w @local-ai/web"
  },
  "devDependencies": {
    "concurrently": "^8.2.2",
    "typescript": "^5.4.5"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### tsconfig.base.json
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

### .env.example
```bash
# Ollama Configuration
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3.2:3b

# Server Configuration
SERVER_PORT=3001

# Web Configuration (for reference)
VITE_API_URL=http://localhost:3001
```

---

## Server Application

### apps/server/package.json
```json
{
  "name": "@local-ai/server",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^4.21.0",
    "express-rate-limit": "^7.4.0",
    "helmet": "^7.1.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/node": "^20.14.0",
    "eslint": "^9.9.0",
    "tsx": "^4.16.0",
    "typescript": "^5.4.5"
  }
}
```

### apps/server/tsconfig.json
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "target": "ES2022"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### apps/server/src/config.ts
```typescript
const ALLOWED_MODEL_PATTERNS = [
  /^llama\d*(\.\d+)?:\d+b$/i,
  /^llama\d*(\.\d+)?$/i,
  /^mistral(:\d+b)?$/i,
  /^codellama(:\d+b)?$/i,
  /^phi\d*(:\d+b)?$/i,
  /^gemma\d*(:\d+b)?$/i,
  /^qwen\d*(:\d+b)?$/i,
  /^deepseek-coder(:\d+b)?$/i,
  /^neural-chat(:\d+b)?$/i,
  /^starling-lm(:\d+b)?$/i,
];

function validateOllamaHost(host: string): string {
  try {
    const url = new URL(host);
    const hostname = url.hostname.toLowerCase();

    const isLocal =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.match(/^172\.(1[6-9]|2[0-9]|3[01])\./) !== null;

    if (!isLocal && !process.env.ALLOW_REMOTE_OLLAMA) {
      console.warn(
        `Warning: OLLAMA_HOST "${host}" is not a local address. ` +
        `Set ALLOW_REMOTE_OLLAMA=true to allow non-local hosts.`
      );
      return 'http://localhost:11434';
    }

    return host;
  } catch {
    console.warn(`Invalid OLLAMA_HOST: "${host}", using default`);
    return 'http://localhost:11434';
  }
}

export function isValidModelName(model: string): boolean {
  if (!model || typeof model !== 'string') return false;
  if (model.length > 64) return false;
  return ALLOWED_MODEL_PATTERNS.some(pattern => pattern.test(model));
}

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  ollamaHost: validateOllamaHost(process.env.OLLAMA_HOST || 'http://localhost:11434'),
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.2:3b',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(','),
  maxPromptLength: 10000,
  maxBodySize: '50kb',
  rateLimit: {
    windowMs: 60 * 1000,
    max: 30,
  },
} as const;
```

### apps/server/src/validation.ts
```typescript
import { z } from 'zod';
import { config, isValidModelName } from './config.js';

export const chatRequestSchema = z.object({
  prompt: z
    .string()
    .min(1, 'Prompt is required')
    .max(config.maxPromptLength, `Prompt must be ${config.maxPromptLength} characters or less`)
    .transform(s => s.trim()),
  model: z
    .string()
    .optional()
    .refine(
      val => !val || isValidModelName(val),
      'Invalid model name format'
    ),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export function validateChatRequest(body: unknown): {
  success: true;
  data: ChatRequest
} | {
  success: false;
  error: string
} {
  const result = chatRequestSchema.safeParse(body);

  if (!result.success) {
    const firstError = result.error.errors[0];
    return {
      success: false,
      error: firstError?.message || 'Invalid request body'
    };
  }

  return { success: true, data: result.data };
}
```

### apps/server/src/ollama.ts
```typescript
import { config } from './config.js';

export interface OllamaStreamChunk {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
  context?: number[];
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface StreamMetrics {
  requestStart: number;
  firstTokenTime: number | null;
  endTime: number | null;
  tokenCount: number;
}

export async function checkOllamaHealth(): Promise<{
  ok: boolean;
  message: string;
  models?: string[];
}> {
  try {
    const response = await fetch(`${config.ollamaHost}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `Ollama returned status ${response.status}`,
      };
    }

    const data = (await response.json()) as { models?: Array<{ name: string }> };
    const models = data.models?.map(m => m.name) || [];

    return {
      ok: true,
      message: 'Ollama is running',
      models,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      ok: false,
      message: `Cannot reach Ollama: ${message}`,
    };
  }
}

export async function* streamFromOllama(
  prompt: string,
  model: string,
  signal?: AbortSignal
): AsyncGenerator<{ chunk: OllamaStreamChunk; metrics: StreamMetrics }> {
  const metrics: StreamMetrics = {
    requestStart: Date.now(),
    firstTokenTime: null,
    endTime: null,
    tokenCount: 0,
  };

  const response = await fetch(`${config.ollamaHost}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      prompt,
      stream: true,
    }),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama error (${response.status}): ${errorText}`);
  }

  if (!response.body) {
    throw new Error('No response body from Ollama');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;

        try {
          const chunk = JSON.parse(line) as OllamaStreamChunk;

          if (metrics.firstTokenTime === null && chunk.response) {
            metrics.firstTokenTime = Date.now();
          }

          if (chunk.response) {
            metrics.tokenCount++;
          }

          if (chunk.done) {
            metrics.endTime = Date.now();
          }

          yield { chunk, metrics: { ...metrics } };
        } catch {
          console.warn('Failed to parse Ollama chunk:', line);
        }
      }
    }

    if (buffer.trim()) {
      try {
        const chunk = JSON.parse(buffer) as OllamaStreamChunk;
        if (chunk.done) {
          metrics.endTime = Date.now();
        }
        yield { chunk, metrics: { ...metrics } };
      } catch {
        console.warn('Failed to parse final Ollama chunk:', buffer);
      }
    }
  } finally {
    reader.releaseLock();
  }
}
```

### apps/server/src/routes.ts
```typescript
import { Router, Request, Response } from 'express';
import { config } from './config.js';
import { validateChatRequest } from './validation.js';
import { checkOllamaHealth, streamFromOllama } from './ollama.js';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  const ollamaStatus = await checkOllamaHealth();

  const status = {
    server: 'ok',
    timestamp: new Date().toISOString(),
    ollama: ollamaStatus,
    config: {
      ollamaHost: config.ollamaHost,
      defaultModel: config.ollamaModel,
    },
  };

  const httpStatus = ollamaStatus.ok ? 200 : 503;
  res.status(httpStatus).json(status);
});

router.post('/chat', async (req: Request, res: Response) => {
  const validation = validateChatRequest(req.body);

  if (!validation.success) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const { prompt, model } = validation.data;
  const selectedModel = model || config.ollamaModel;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const controller = new AbortController();

  req.on('close', () => {
    controller.abort();
  });

  try {
    const stream = streamFromOllama(prompt, selectedModel, controller.signal);

    for await (const { chunk, metrics } of stream) {
      if (controller.signal.aborted) {
        break;
      }

      const sseData = JSON.stringify({
        type: chunk.done ? 'done' : 'token',
        content: chunk.response,
        metrics: chunk.done
          ? {
              ttft: metrics.firstTokenTime
                ? metrics.firstTokenTime - metrics.requestStart
                : null,
              totalTime: metrics.endTime
                ? metrics.endTime - metrics.requestStart
                : null,
              tokenCount: metrics.tokenCount,
            }
          : undefined,
      });

      res.write(`data: ${sseData}\n\n`);
    }
  } catch (error) {
    if (controller.signal.aborted) {
      res.write(`data: ${JSON.stringify({ type: 'cancelled' })}\n\n`);
    } else {
      const message = error instanceof Error ? error.message : 'Stream error';

      let errorType = 'error';
      if (message.includes('ECONNREFUSED')) {
        errorType = 'ollama_not_running';
      } else if (message.includes('model') && message.includes('not found')) {
        errorType = 'model_not_found';
      }

      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          errorType,
          message,
        })}\n\n`
      );
    }
  } finally {
    res.end();
  }
});

export default router;
```

### apps/server/src/index.ts
```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import routes from './routes.js';

const app = express();

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || config.allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

app.use(rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
}));

app.use(express.json({ limit: config.maxBodySize }));

app.use('/api', routes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║           Local AI Inference Demo - Server                ║
╠════════════════════════════════════════════════════════════╣
║  Server running at:    http://localhost:${config.port}               ║
║  Ollama host:          ${config.ollamaHost.padEnd(30)}║
║  Default model:        ${config.ollamaModel.padEnd(30)}║
║  Allowed origins:      ${config.allowedOrigins[0]?.padEnd(30) || 'none'.padEnd(30)}║
╚════════════════════════════════════════════════════════════╝

Endpoints:
  GET  /api/health  - Check server and Ollama status
  POST /api/chat    - Stream chat response

Press Ctrl+C to stop the server.
`);
});
```

---

## Web Application

### apps/web/package.json
```json
{
  "name": "@local-ai/web",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "eslint": "^9.9.0",
    "typescript": "^5.4.5",
    "vite": "^5.4.0"
  }
}
```

### apps/web/tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

### apps/web/vite.config.ts
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
```

### apps/web/index.html
```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="Local AI Inference Demo - Chat with LLMs running locally via Ollama" />
    <title>Local AI Inference Demo</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### apps/web/src/types.ts
```typescript
export interface ChatMetrics {
  ttft: number | null;
  totalTime: number | null;
  tokenCount: number;
}

export interface StreamEvent {
  type: 'token' | 'done' | 'error' | 'cancelled';
  content?: string;
  metrics?: ChatMetrics;
  errorType?: string;
  message?: string;
}

export interface HealthStatus {
  server: string;
  timestamp: string;
  ollama: {
    ok: boolean;
    message: string;
    models?: string[];
  };
  config: {
    ollamaHost: string;
    defaultModel: string;
  };
}

export type ChatStatus = 'idle' | 'loading' | 'streaming' | 'error';
```

### apps/web/src/api.ts
```typescript
import type { HealthStatus, StreamEvent } from './types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export async function checkHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_URL}/api/health`);
  return response.json();
}

export async function* streamChat(
  prompt: string,
  model: string | undefined,
  signal: AbortSignal
): AsyncGenerator<StreamEvent> {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt, model }),
    signal,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  if (!response.body) {
    throw new Error('No response body');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const event = JSON.parse(line.slice(6)) as StreamEvent;
            yield event;
          } catch {
            console.warn('Failed to parse SSE event:', line);
          }
        }
      }
    }

    if (buffer.startsWith('data: ')) {
      try {
        const event = JSON.parse(buffer.slice(6)) as StreamEvent;
        yield event;
      } catch {
        console.warn('Failed to parse final SSE event:', buffer);
      }
    }
  } finally {
    reader.releaseLock();
  }
}
```

### apps/web/src/main.tsx
```typescript
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element not found');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

### apps/web/src/App.tsx
```typescript
import { useChat } from './hooks/useChat';
import { useHealth } from './hooks/useHealth';
import { StatusIndicator } from './components/StatusIndicator';
import { PromptForm } from './components/PromptForm';
import { ResponsePanel } from './components/ResponsePanel';
import { MetricsDisplay } from './components/MetricsDisplay';
import './styles.css';

export function App() {
  const { health, loading: healthLoading, error: healthError, refresh } = useHealth();
  const { response, status, error, metrics, sendMessage, stopGeneration, reset } = useChat();

  const isServerReady = !healthLoading && !healthError && health?.ollama.ok;

  return (
    <div className="app">
      <header className="header">
        <h1>Local AI Inference Demo</h1>
        <StatusIndicator
          health={health}
          loading={healthLoading}
          error={healthError}
          onRefresh={refresh}
        />
      </header>

      <main className="main">
        <div className="chat-container">
          <ResponsePanel
            response={response}
            status={status}
            error={error}
          />

          <MetricsDisplay metrics={metrics} status={status} />

          <PromptForm
            status={status}
            onSubmit={sendMessage}
            onStop={stopGeneration}
            disabled={!isServerReady}
            availableModels={health?.ollama.models}
            defaultModel={health?.config.defaultModel}
          />

          {response && status === 'idle' && (
            <button className="clear-btn" onClick={reset}>
              Clear conversation
            </button>
          )}
        </div>
      </main>

      <footer className="footer">
        <p>
          Powered by <a href="https://ollama.ai" target="_blank" rel="noopener noreferrer">Ollama</a>
          {' • '}
          Running locally on your machine
        </p>
      </footer>
    </div>
  );
}
```

### apps/web/src/hooks/useChat.ts
```typescript
import { useState, useRef, useCallback } from 'react';
import { streamChat } from '../api';
import type { ChatMetrics, ChatStatus } from '../types';

export function useChat() {
  const [response, setResponse] = useState('');
  const [status, setStatus] = useState<ChatStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<ChatMetrics | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (prompt: string, model?: string) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    const { signal } = abortControllerRef.current;

    setResponse('');
    setStatus('loading');
    setError(null);
    setMetrics(null);

    try {
      const stream = streamChat(prompt, model, signal);
      let firstToken = false;

      for await (const event of stream) {
        if (signal.aborted) break;

        switch (event.type) {
          case 'token':
            if (!firstToken) {
              setStatus('streaming');
              firstToken = true;
            }
            if (event.content) {
              setResponse(prev => prev + event.content);
            }
            break;

          case 'done':
            setStatus('idle');
            if (event.metrics) {
              setMetrics(event.metrics);
            }
            break;

          case 'error':
            setStatus('error');
            setError(event.message || 'An error occurred');
            break;

          case 'cancelled':
            setStatus('idle');
            break;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStatus('idle');
        return;
      }

      setStatus('error');
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      abortControllerRef.current = null;
    }
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setStatus('idle');
    }
  }, []);

  const reset = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setResponse('');
    setStatus('idle');
    setError(null);
    setMetrics(null);
  }, []);

  return {
    response,
    status,
    error,
    metrics,
    sendMessage,
    stopGeneration,
    reset,
  };
}
```

### apps/web/src/hooks/useHealth.ts
```typescript
import { useState, useEffect, useCallback } from 'react';
import { checkHealth } from '../api';
import type { HealthStatus } from '../types';

export function useHealth(refreshInterval = 30000) {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const status = await checkHealth();
      setHealth(status);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check health');
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, refreshInterval);
    return () => clearInterval(interval);
  }, [refresh, refreshInterval]);

  return { health, loading, error, refresh };
}
```

### apps/web/src/components/StatusIndicator.tsx
```typescript
import type { HealthStatus } from '../types';

interface StatusIndicatorProps {
  health: HealthStatus | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function StatusIndicator({ health, loading, error, onRefresh }: StatusIndicatorProps) {
  if (loading) {
    return (
      <div className="status-indicator loading">
        <span className="status-dot"></span>
        Checking status...
      </div>
    );
  }

  if (error || !health) {
    return (
      <div className="status-indicator error">
        <span className="status-dot"></span>
        <span>Server unavailable</span>
        <button onClick={onRefresh} className="refresh-btn" title="Retry connection">
          ↻
        </button>
      </div>
    );
  }

  if (!health.ollama.ok) {
    return (
      <div className="status-indicator warning">
        <span className="status-dot"></span>
        <span>Ollama not running</span>
        <button onClick={onRefresh} className="refresh-btn" title="Retry connection">
          ↻
        </button>
      </div>
    );
  }

  return (
    <div className="status-indicator connected">
      <span className="status-dot"></span>
      <span>Connected • {health.config.defaultModel}</span>
      <button onClick={onRefresh} className="refresh-btn" title="Refresh status">
        ↻
      </button>
    </div>
  );
}
```

### apps/web/src/components/PromptForm.tsx
```typescript
import { useState, useCallback, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatStatus } from '../types';

interface PromptFormProps {
  status: ChatStatus;
  onSubmit: (prompt: string, model?: string) => void;
  onStop: () => void;
  disabled?: boolean;
  availableModels?: string[];
  defaultModel?: string;
}

const EXAMPLE_PROMPTS = [
  'Explain quantum computing in simple terms',
  'Write a haiku about programming',
  'What are the benefits of TypeScript?',
  'Explain the difference between REST and GraphQL',
];

export function PromptForm({
  status,
  onSubmit,
  onStop,
  disabled,
  availableModels,
  defaultModel,
}: PromptFormProps) {
  const [prompt, setPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState(defaultModel || '');

  const isActive = status === 'loading' || status === 'streaming';
  const isDisabled = disabled || (!isActive && !prompt.trim());

  const handleSubmit = useCallback((e: FormEvent) => {
    e.preventDefault();
    if (isActive) {
      onStop();
    } else if (prompt.trim()) {
      onSubmit(prompt.trim(), selectedModel || undefined);
    }
  }, [prompt, selectedModel, isActive, onSubmit, onStop]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (prompt.trim() && !isActive) {
        onSubmit(prompt.trim(), selectedModel || undefined);
      }
    }
  }, [prompt, selectedModel, isActive, onSubmit]);

  const handleExampleClick = useCallback((example: string) => {
    setPrompt(example);
  }, []);

  return (
    <form onSubmit={handleSubmit} className="prompt-form">
      <div className="form-controls">
        {availableModels && availableModels.length > 0 && (
          <select
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            className="model-select"
            disabled={isActive}
            aria-label="Select model"
          >
            <option value="">Default model</option>
            {availableModels.map(model => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="textarea-container">
        <textarea
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter your prompt... (Shift+Enter for new line)"
          disabled={isActive}
          rows={3}
          aria-label="Prompt input"
        />
      </div>

      <div className="form-actions">
        <div className="example-prompts">
          <span className="example-label">Try:</span>
          {EXAMPLE_PROMPTS.map((example, i) => (
            <button
              key={i}
              type="button"
              className="example-btn"
              onClick={() => handleExampleClick(example)}
              disabled={isActive}
            >
              {example.slice(0, 25)}...
            </button>
          ))}
        </div>

        <button
          type="submit"
          className={`submit-btn ${isActive ? 'stop' : 'send'}`}
          disabled={isDisabled && !isActive}
        >
          {status === 'loading' ? 'Loading...' : isActive ? 'Stop' : 'Send'}
        </button>
      </div>
    </form>
  );
}
```

### apps/web/src/components/ResponsePanel.tsx
```typescript
import { useCallback, useRef, useEffect } from 'react';
import type { ChatStatus } from '../types';

interface ResponsePanelProps {
  response: string;
  status: ChatStatus;
  error: string | null;
}

export function ResponsePanel({ response, status, error }: ResponsePanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current && status === 'streaming') {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [response, status]);

  const handleCopy = useCallback(async () => {
    if (response) {
      try {
        await navigator.clipboard.writeText(response);
      } catch {
        console.error('Failed to copy to clipboard');
      }
    }
  }, [response]);

  if (status === 'error' && error) {
    return (
      <div className="response-panel error">
        <div className="error-content">
          <div className="error-icon">⚠</div>
          <div className="error-message">
            <strong>Error</strong>
            <p>{error}</p>
            {error.includes('ECONNREFUSED') && (
              <p className="error-hint">
                Make sure Ollama is running: <code>ollama serve</code>
              </p>
            )}
            {error.includes('model') && (
              <p className="error-hint">
                Pull the model first: <code>ollama pull llama3.2:3b</code>
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (status === 'idle' && !response) {
    return (
      <div className="response-panel empty">
        <div className="empty-state">
          <div className="empty-icon">💬</div>
          <p>Enter a prompt to start chatting with the local LLM</p>
        </div>
      </div>
    );
  }

  return (
    <div className="response-panel" ref={containerRef}>
      {response && (
        <button
          className="copy-btn"
          onClick={handleCopy}
          title="Copy to clipboard"
          aria-label="Copy response to clipboard"
        >
          📋
        </button>
      )}
      <div className="response-content">
        {response}
        {status === 'streaming' && <span className="cursor">▊</span>}
      </div>
      {status === 'loading' && !response && (
        <div className="loading-indicator">
          <span className="loading-dot"></span>
          <span className="loading-dot"></span>
          <span className="loading-dot"></span>
        </div>
      )}
    </div>
  );
}
```

### apps/web/src/components/MetricsDisplay.tsx
```typescript
import type { ChatMetrics, ChatStatus } from '../types';

interface MetricsDisplayProps {
  metrics: ChatMetrics | null;
  status: ChatStatus;
}

function formatTime(ms: number | null): string {
  if (ms === null) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function MetricsDisplay({ metrics, status }: MetricsDisplayProps) {
  if (status === 'loading') {
    return (
      <div className="metrics-display">
        <div className="metric">
          <span className="metric-label">TTFT</span>
          <span className="metric-value loading">...</span>
        </div>
        <div className="metric">
          <span className="metric-label">Total</span>
          <span className="metric-value loading">...</span>
        </div>
        <div className="metric">
          <span className="metric-label">Tokens</span>
          <span className="metric-value loading">...</span>
        </div>
      </div>
    );
  }

  if (status === 'streaming') {
    return (
      <div className="metrics-display streaming">
        <div className="metric">
          <span className="metric-label">Status</span>
          <span className="metric-value">Streaming...</span>
        </div>
      </div>
    );
  }

  if (!metrics) {
    return null;
  }

  const tokensPerSecond = metrics.totalTime && metrics.tokenCount
    ? (metrics.tokenCount / (metrics.totalTime / 1000)).toFixed(1)
    : '-';

  return (
    <div className="metrics-display">
      <div className="metric">
        <span className="metric-label">TTFT</span>
        <span className="metric-value">{formatTime(metrics.ttft)}</span>
      </div>
      <div className="metric">
        <span className="metric-label">Total</span>
        <span className="metric-value">{formatTime(metrics.totalTime)}</span>
      </div>
      <div className="metric">
        <span className="metric-label">Tokens</span>
        <span className="metric-value">{metrics.tokenCount}</span>
      </div>
      <div className="metric">
        <span className="metric-label">Speed</span>
        <span className="metric-value">{tokensPerSecond} t/s</span>
      </div>
    </div>
  );
}
```

### apps/web/src/styles.css
```css
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:root {
  --bg-primary: #0a0a0a;
  --bg-secondary: #141414;
  --bg-tertiary: #1a1a1a;
  --text-primary: #fafafa;
  --text-secondary: #a0a0a0;
  --text-muted: #666;
  --accent: #3b82f6;
  --accent-hover: #2563eb;
  --error: #ef4444;
  --warning: #f59e0b;
  --success: #22c55e;
  --border: #2a2a2a;
  --radius: 8px;
  --font-mono: 'SF Mono', 'Fira Code', 'Consolas', monospace;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: var(--bg-primary);
  color: var(--text-primary);
  min-height: 100vh;
  line-height: 1.6;
}

.app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  max-width: 900px;
  margin: 0 auto;
  padding: 1rem;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 0;
  border-bottom: 1px solid var(--border);
  margin-bottom: 1.5rem;
}

.header h1 {
  font-size: 1.25rem;
  font-weight: 600;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: var(--text-secondary);
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-muted);
}

.status-indicator.connected .status-dot { background: var(--success); }
.status-indicator.warning .status-dot { background: var(--warning); }
.status-indicator.error .status-dot { background: var(--error); }
.status-indicator.loading .status-dot {
  background: var(--accent);
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.refresh-btn {
  background: none;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 1rem;
  padding: 0.25rem;
  transition: color 0.2s;
}

.refresh-btn:hover {
  color: var(--text-primary);
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.chat-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  flex: 1;
}

.response-panel {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.5rem;
  min-height: 300px;
  max-height: 500px;
  overflow-y: auto;
  position: relative;
}

.response-panel.empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-state {
  text-align: center;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 2rem;
  margin-bottom: 0.5rem;
}

.response-panel.error {
  border-color: var(--error);
  background: rgba(239, 68, 68, 0.1);
}

.error-content {
  display: flex;
  gap: 1rem;
}

.error-icon {
  font-size: 1.5rem;
  color: var(--error);
}

.error-message {
  flex: 1;
}

.error-message strong {
  color: var(--error);
  display: block;
  margin-bottom: 0.5rem;
}

.error-hint {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  color: var(--text-secondary);
}

.error-hint code {
  background: var(--bg-tertiary);
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 0.8rem;
}

.response-content {
  white-space: pre-wrap;
  word-break: break-word;
  font-family: var(--font-mono);
  font-size: 0.9rem;
  line-height: 1.7;
}

.cursor {
  animation: blink 1s infinite;
  color: var(--accent);
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.copy-btn {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 0.375rem 0.5rem;
  cursor: pointer;
  opacity: 0.7;
  transition: opacity 0.2s;
}

.copy-btn:hover {
  opacity: 1;
}

.loading-indicator {
  display: flex;
  gap: 0.375rem;
  padding: 1rem 0;
}

.loading-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  animation: bounce 1.4s infinite both;
}

.loading-dot:nth-child(1) { animation-delay: 0s; }
.loading-dot:nth-child(2) { animation-delay: 0.2s; }
.loading-dot:nth-child(3) { animation-delay: 0.4s; }

@keyframes bounce {
  0%, 80%, 100% {
    transform: translateY(0);
  }
  40% {
    transform: translateY(-8px);
  }
}

.metrics-display {
  display: flex;
  gap: 1.5rem;
  padding: 0.75rem 1rem;
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.metric {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.metric-label {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.metric-value {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  color: var(--text-primary);
}

.metric-value.loading {
  color: var(--text-muted);
}

.prompt-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.form-controls {
  display: flex;
  gap: 0.5rem;
}

.model-select {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.5rem 0.75rem;
  color: var(--text-primary);
  font-size: 0.875rem;
  cursor: pointer;
}

.model-select:focus {
  outline: none;
  border-color: var(--accent);
}

.textarea-container textarea {
  width: 100%;
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1rem;
  color: var(--text-primary);
  font-size: 1rem;
  resize: vertical;
  min-height: 80px;
  font-family: inherit;
}

.textarea-container textarea:focus {
  outline: none;
  border-color: var(--accent);
}

.textarea-container textarea::placeholder {
  color: var(--text-muted);
}

.textarea-container textarea:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.form-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.example-prompts {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  flex: 1;
}

.example-label {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.example-btn {
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 0.25rem 0.5rem;
  color: var(--text-secondary);
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 180px;
}

.example-btn:hover:not(:disabled) {
  background: var(--bg-secondary);
  color: var(--text-primary);
  border-color: var(--accent);
}

.example-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.submit-btn {
  background: var(--accent);
  border: none;
  border-radius: var(--radius);
  padding: 0.75rem 1.5rem;
  color: white;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
  white-space: nowrap;
}

.submit-btn:hover:not(:disabled) {
  background: var(--accent-hover);
}

.submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.submit-btn.stop {
  background: var(--error);
}

.submit-btn.stop:hover:not(:disabled) {
  background: #dc2626;
}

.clear-btn {
  background: none;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.5rem 1rem;
  color: var(--text-secondary);
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
  align-self: center;
}

.clear-btn:hover {
  border-color: var(--text-muted);
  color: var(--text-primary);
}

.footer {
  padding: 1.5rem 0;
  border-top: 1px solid var(--border);
  margin-top: 1.5rem;
  text-align: center;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.footer a {
  color: var(--accent);
  text-decoration: none;
}

.footer a:hover {
  text-decoration: underline;
}

@media (max-width: 640px) {
  .header {
    flex-direction: column;
    gap: 0.75rem;
    align-items: flex-start;
  }

  .example-prompts {
    display: none;
  }

  .metrics-display {
    flex-wrap: wrap;
    gap: 1rem;
  }

  .metric {
    min-width: calc(50% - 0.5rem);
  }
}
```

---

## Project Structure

```
local-ai-inference-demo/
├── apps/
│   ├── server/                 # Express backend
│   │   ├── src/
│   │   │   ├── config.ts       # Environment + security config
│   │   │   ├── index.ts        # Entry point + middleware
│   │   │   ├── ollama.ts       # Ollama streaming client
│   │   │   ├── routes.ts       # API endpoints
│   │   │   └── validation.ts   # Zod request validation
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/                    # Vite React frontend
│       ├── src/
│       │   ├── components/
│       │   │   ├── MetricsDisplay.tsx
│       │   │   ├── PromptForm.tsx
│       │   │   ├── ResponsePanel.tsx
│       │   │   └── StatusIndicator.tsx
│       │   ├── hooks/
│       │   │   ├── useChat.ts
│       │   │   └── useHealth.ts
│       │   ├── api.ts
│       │   ├── App.tsx
│       │   ├── main.tsx
│       │   ├── styles.css
│       │   └── types.ts
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       └── vite.config.ts
├── docs/
│   └── llm-content.md          # This file
├── .env.example
├── .gitignore
├── package.json                # Workspace root
├── README.md
└── tsconfig.base.json
```

---

## API Reference

### GET /api/health
Returns server and Ollama status.

**Response:**
```json
{
  "server": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "ollama": {
    "ok": true,
    "message": "Ollama is running",
    "models": ["llama3.2:3b"]
  },
  "config": {
    "ollamaHost": "http://localhost:11434",
    "defaultModel": "llama3.2:3b"
  }
}
```

### POST /api/chat
Streams a chat response from the LLM.

**Request:**
```json
{
  "prompt": "Your question here",
  "model": "llama3.2:3b"
}
```

**Response (SSE):**
```
data: {"type":"token","content":"Hello"}
data: {"type":"token","content":" there"}
data: {"type":"done","metrics":{"ttft":245,"totalTime":1523,"tokenCount":42}}
```

---

## Security Features

| Feature | Implementation |
|---------|----------------|
| CORS | Locked to localhost origins |
| Body Size | Max 50KB |
| Input Validation | Zod schema, max 10K chars |
| Rate Limiting | 30 req/min per IP |
| Security Headers | Helmet middleware |
| Model Allowlist | Regex patterns |
| SSRF Protection | Local addresses only |
