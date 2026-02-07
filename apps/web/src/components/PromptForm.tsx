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
