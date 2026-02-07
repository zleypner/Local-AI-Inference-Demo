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
