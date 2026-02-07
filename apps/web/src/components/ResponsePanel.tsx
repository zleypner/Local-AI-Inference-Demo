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
