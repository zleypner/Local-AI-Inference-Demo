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
