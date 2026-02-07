import { z } from 'zod';
import { config, isValidModelName } from './config.js';

export const chatRequestSchema = z.object({
  prompt: z
    .string()
    .min(1, 'Prompt is required')
    .max(config.maxPromptLength, `Prompt must be ${config.maxPromptLength} characters or less`)
    .transform(s => s.trim()),
  model: z
    .string()
    .optional()
    .refine(
      val => !val || isValidModelName(val),
      'Invalid model name format'
    ),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export function validateChatRequest(body: unknown): {
  success: true;
  data: ChatRequest
} | {
  success: false;
  error: string
} {
  const result = chatRequestSchema.safeParse(body);

  if (!result.success) {
    const firstError = result.error.errors[0];
    return {
      success: false,
      error: firstError?.message || 'Invalid request body'
    };
  }

  return { success: true, data: result.data };
}
