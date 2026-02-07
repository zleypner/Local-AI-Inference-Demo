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
