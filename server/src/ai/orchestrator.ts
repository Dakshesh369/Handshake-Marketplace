import { logger } from '../config/logger.js';
import { callChatCompletion, type ProviderMessage } from './provider.js';
import { buildSystemPrompt, TOOL_DEFINITIONS } from './prompt.js';
import { executeTool, type ToolUser } from './tools.js';
import { localAssistantReply, type AssistantReply } from './local.js';

const MAX_TOOL_ROUNDS = 3;
const MAX_HISTORY_MESSAGES = 16;

export interface HistoryMessage {
  role: 'USER' | 'ASSISTANT';
  content: string;
}

function toProviderHistory(history: HistoryMessage[]): ProviderMessage[] {
  return history.slice(-MAX_HISTORY_MESSAGES).map((message) => ({
    role: message.role === 'USER' ? 'user' : 'assistant',
    content: message.content,
  }));
}

/**
 * Runs the provider tool-calling loop. Marketplace data can only enter the
 * answer through the read-only tools; drafts are produced by draft tools and
 * are never persisted here.
 */
export async function assistantReply(
  user: ToolUser,
  history: HistoryMessage[],
  userMessage: string,
): Promise<AssistantReply> {
  try {
    const messages: ProviderMessage[] = [
      { role: 'system', content: buildSystemPrompt(user) },
      ...toProviderHistory(history),
      { role: 'user', content: userMessage },
    ];

    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      const response = await callChatCompletion(messages, TOOL_DEFINITIONS);

      if (response.toolCalls.length === 0) {
        if (response.content && response.content.trim().length > 0) {
          return { content: response.content.trim().slice(0, 8000), mode: 'PROVIDER' };
        }
        break;
      }

      messages.push({
        role: 'assistant',
        content: response.content,
        tool_calls: response.toolCalls,
      });

      const toolMessages = await Promise.all(
        response.toolCalls.map(async (toolCall) => {
          const result = await executeTool(
            toolCall.function.name,
            toolCall.function.arguments,
            user,
          );
          return {
            role: 'tool' as const,
            tool_call_id: toolCall.id,
            name: toolCall.function.name,
            content: result.content,
          };
        }),
      );
      messages.push(...toolMessages);
    }

    // Tool budget exhausted (or the provider returned an empty message).
    // Ask once more without tools, so the model must answer from tool results.
    try {
      const final = await callChatCompletion(messages);
      if (final.content && final.content.trim().length > 0) {
        return { content: final.content.trim().slice(0, 8000), mode: 'PROVIDER' };
      }
    } catch (error) {
      logger.warn({ err: error }, 'Final AI provider completion failed');
    }

    return await localAssistantReply(user, userMessage);
  } catch (error) {
    logger.warn({ err: error }, 'AI provider flow failed; falling back to local assistant');
    return localAssistantReply(user, userMessage);
  }
}
