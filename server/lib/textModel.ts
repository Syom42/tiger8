import { HTTPException } from 'hono/http-exception';
import { env } from '../config/env.js';

type Message = { role: 'system' | 'user' | 'assistant'; content: string };
export async function completeText(messages: Message[], options: { temperature: number; tokens: number; json?: boolean }) {
  const { GROQ_API_KEY: key, GROQ_MODEL: model } = env();
  if (!key) throw new HTTPException(503, { message: 'text service unavailable' });
  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ model, messages, temperature: options.temperature, max_completion_tokens: options.tokens,
        ...(model.startsWith('openai/gpt-oss') && { reasoning_effort: 'low', include_reasoning: false }),
        ...(options.json && { response_format: { type: 'json_object' } }),
      }),
    });
  } catch { throw new HTTPException(503, { message: 'text service unavailable' }); }
  if (!response.ok) {
    console.error('[text model] upstream status', response.status, model);
    throw new HTTPException(response.status === 429 ? 429 : 503, { message: 'text service unavailable' });
  }
  const data = await response.json().catch(() => null) as {
    choices?: { finish_reason?: string; message?: { content?: unknown } }[];
  } | null;
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (choice?.finish_reason !== 'stop' || typeof content !== 'string' || !content.trim() ||
      /<\/?think>|<\|(?:channel|start|end)\|>/.test(content)) {
    throw new HTTPException(502, { message: 'incomplete text response' });
  }
  return content.trim();
}
