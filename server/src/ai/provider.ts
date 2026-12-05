import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface ProviderToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface ProviderMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: ProviderToolCall[];
  tool_call_id?: string;
  name?: string;
}

interface ChatChoice {
  message: {
    role: 'assistant';
    content: string | null;
    tool_calls?: ProviderToolCall[];
  };
  finish_reason?: string;
}

interface ChatResponse {
  choices?: ChatChoice[];
}

export function isProviderConfigured(): boolean {
  return env.aiProviderConfigured;
}

/**
 * Minimal OpenAI-compatible chat-completions client.
 * The provider SDK is intentionally not used to keep the server dependency surface small.
 */
export async function callChatCompletion(
  messages: ProviderMessage[],
  tools?: readonly unknown[],
): Promise<{ content: string | null; toolCalls: ProviderToolCall[] }> {
  if (!env.AI_API_KEY) throw new Error('AI provider is not configured.');

  const url = `${env.AI_BASE_URL.replace(/\/$/, '')}/chat/completions`;
  const body: Record<string, unknown> = {
    model: env.AI_MODEL,
    messages,
    temperature: 0.4,
    max_tokens: 900,
  };
  if (tools && tools.length > 0) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.AI_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(env.AI_TIMEOUT_MS),
    });
  } catch (error) {
    logger.warn({ err: error }, 'AI provider request failed');
    throw new Error('AI provider request failed.');
  }

  if (!response.ok) {
    logger.warn({ status: response.status }, 'AI provider returned a non-2xx response');
    throw new Error(`AI provider returned status ${response.status}.`);
  }

  const data = (await response.json()) as ChatResponse;
  const message = data.choices?.[0]?.message;
  if (!message) throw new Error('AI provider returned no message.');

  return {
    content: typeof message.content === 'string' ? message.content : null,
    toolCalls: Array.isArray(message.tool_calls) ? message.tool_calls : [],
  };
}

/** Extracts a JSON object from plain text or a fenced code block. */
export function parseProviderJson<T>(content: string | null): T {
  if (!content) throw new Error('Empty provider response.');
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? content).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Provider response did not contain JSON.');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}
