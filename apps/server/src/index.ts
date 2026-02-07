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
