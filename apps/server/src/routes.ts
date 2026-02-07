import { Router, Request, Response } from 'express';
import { config } from './config.js';
import { validateChatRequest } from './validation.js';
import { checkOllamaHealth, streamFromOllama } from './ollama.js';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  const ollamaStatus = await checkOllamaHealth();

  const status = {
    server: 'ok',
    timestamp: new Date().toISOString(),
    ollama: ollamaStatus,
    config: {
      ollamaHost: config.ollamaHost,
      defaultModel: config.ollamaModel,
    },
  };

  const httpStatus = ollamaStatus.ok ? 200 : 503;
  res.status(httpStatus).json(status);
});

router.post('/chat', async (req: Request, res: Response) => {
  const validation = validateChatRequest(req.body);

  if (!validation.success) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const { prompt, model } = validation.data;
  const selectedModel = model || config.ollamaModel;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const controller = new AbortController();

  req.on('close', () => {
    controller.abort();
  });

  try {
    const stream = streamFromOllama(prompt, selectedModel, controller.signal);

    for await (const { chunk, metrics } of stream) {
      if (controller.signal.aborted) {
        break;
      }

      const sseData = JSON.stringify({
        type: chunk.done ? 'done' : 'token',
        content: chunk.response,
        metrics: chunk.done
          ? {
              ttft: metrics.firstTokenTime
                ? metrics.firstTokenTime - metrics.requestStart
                : null,
              totalTime: metrics.endTime
                ? metrics.endTime - metrics.requestStart
                : null,
              tokenCount: metrics.tokenCount,
            }
          : undefined,
      });

      res.write(`data: ${sseData}\n\n`);
    }
  } catch (error) {
    if (controller.signal.aborted) {
      res.write(`data: ${JSON.stringify({ type: 'cancelled' })}\n\n`);
    } else {
      const message = error instanceof Error ? error.message : 'Stream error';

      let errorType = 'error';
      if (message.includes('ECONNREFUSED')) {
        errorType = 'ollama_not_running';
      } else if (message.includes('model') && message.includes('not found')) {
        errorType = 'model_not_found';
      }

      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          errorType,
          message,
        })}\n\n`
      );
    }
  } finally {
    res.end();
  }
});

export default router;
