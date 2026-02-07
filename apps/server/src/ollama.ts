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
