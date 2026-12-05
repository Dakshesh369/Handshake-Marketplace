import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiApi } from '../../lib/endpoints';
import { formatRelative } from '../../lib/format';
import type { AiMessage } from '../../lib/types';
import { Badge, Button, Spinner } from '../ui';

const QUICK_PROMPTS = [
  'What projects match my skills right now?',
  'How should I price a small web project?',
  'Help me describe my experience in a clearer way.',
];

export function AssistantWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending, open]);

  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);

  if (!user) return null;

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    const wasNew = conversationId === null;
    setSending(true);
    setError(null);
    setDraft('');
    try {
      let activeId = conversationId;
      if (!activeId) {
        const created = await aiApi.createConversation(trimmed.slice(0, 60));
        activeId = created.conversation.id;
        setConversationId(activeId);
      }
      const response = await aiApi.sendMessage(activeId, trimmed);
      setMessages((previous) =>
        wasNew
          ? [response.userMessage, response.assistantMessage]
          : [...previous, response.userMessage, response.assistantMessage],
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The assistant could not respond.');
      setDraft(trimmed);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      {open ? (
        <div
          className="fixed bottom-24 right-4 z-50 flex max-h-[min(34rem,calc(100dvh-8rem))] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-paper-200 bg-white shadow-[0_30px_90px_-30px_rgba(15,30,51,0.5)] md:bottom-6 md:right-6"
          role="dialog"
          aria-label="Marketplace assistant"
        >
          <div className="flex items-center justify-between gap-3 border-b border-paper-100 bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-teal-300">
                <Sparkles aria-hidden="true" size={16} />
              </span>
              <div>
                <p className="text-sm font-semibold leading-4">Handshake assistant</p>
                <p className="mt-0.5 text-[10px] text-paper-100/60">Reads live data · drafts only</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                to="/assistant"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-paper-100/70 transition hover:bg-white/10 hover:text-white"
                aria-label="Open the full assistant page"
              >
                <ArrowUpRight aria-hidden="true" size={16} />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-paper-100/70 transition hover:bg-white/10 hover:text-white"
                aria-label="Close assistant"
              >
                <X aria-hidden="true" size={16} />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-paper-50/60 px-3 py-4">
            {messages.length === 0 ? (
              <div className="px-1">
                <p className="font-display text-base font-semibold text-navy-900">
                  What are you working on?
                </p>
                <p className="mt-1 text-xs leading-5 text-ink-600">
                  Ask about live projects, realistic budgets, or how to phrase your experience. I
                  will never submit anything for you.
                </p>
                <div className="mt-3 space-y-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      disabled={sending}
                      className="w-full rounded-xl border border-paper-200 bg-white px-3 py-2 text-left text-[11px] font-medium leading-5 text-ink-700 transition hover:border-teal-400 hover:text-teal-700 disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={message.role === 'USER' ? 'flex justify-end' : 'flex items-start gap-2'}
                  >
                    {message.role === 'ASSISTANT' ? (
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700">
                        <Bot aria-hidden="true" size={12} />
                      </span>
                    ) : null}
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-5 ${
                        message.role === 'USER'
                          ? 'rounded-tr-md bg-navy-900 text-white'
                          : 'rounded-tl-md border border-paper-200 bg-white text-ink-700'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    </div>
                  </div>
                ))}
                {sending ? (
                  <div className="flex items-center gap-2 px-1 text-[10px] text-ink-500">
                    <Spinner size={13} className="text-teal-600" />
                    Reading the marketplace…
                  </div>
                ) : null}
                {messages.length > 0 && !sending ? (
                  <p className="px-1 text-right text-[9px] text-ink-500">
                    Last reply {formatRelative(messages[messages.length - 1]?.createdAt)}
                  </p>
                ) : null}
              </div>
            )}
            {error ? (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-5 text-rose-700">
                {error}
              </p>
            ) : null}
          </div>

          <form
            className="border-t border-paper-100 bg-white p-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(draft);
            }}
          >
            <div className="flex items-end gap-1.5 rounded-xl border border-paper-200 bg-white p-1 focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/15">
              <textarea
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value.slice(0, 2000))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={2}
                placeholder="Ask the assistant…"
                aria-label="Message the marketplace assistant"
                className="max-h-24 min-h-[42px] flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-xs leading-5 text-ink-900 placeholder:text-ink-500/70 focus:outline-none"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!draft.trim() || sending}
                loading={sending}
                aria-label="Send message"
              >
                <Send aria-hidden="true" size={13} />
              </Button>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
              <p className="flex items-center gap-1 text-[9px] text-ink-500">
                <ShieldCheck aria-hidden="true" size={10} />
                Never submits for you
              </p>
              <Badge tone="muted">AI</Badge>
            </div>
          </form>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`fixed bottom-24 right-4 z-50 grid h-12 w-12 place-items-center rounded-full text-white shadow-[0_16px_40px_-12px_rgba(15,30,51,0.5)] transition hover:-translate-y-0.5 md:bottom-6 md:right-6 ${
          open ? 'bg-navy-800' : 'bg-navy-900'
        }`}
        aria-label={open ? 'Close marketplace assistant' : 'Open marketplace assistant'}
        aria-expanded={open}
      >
        {open ? <X aria-hidden="true" size={20} /> : <Sparkles aria-hidden="true" size={21} />}
        {!open ? (
          <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-paper-50 bg-teal-500" />
        ) : null}
      </button>
    </>
  );
}
