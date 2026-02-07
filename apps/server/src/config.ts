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
