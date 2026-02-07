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
