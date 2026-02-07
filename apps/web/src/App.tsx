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
