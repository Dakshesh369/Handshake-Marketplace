import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Check,
  Compass,
  Copy,
  History,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { aiApi } from '../lib/endpoints';
import { ASSISTANT_SUGGESTIONS } from '../lib/content';
import { formatRelative, pluralize } from '../lib/format';
import type { AiMessage, ConversationSummary } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  RichText,
  Skeleton,
} from '../components/ui';
import { ConfirmDialog } from '../components/ui/Dialog';

export function AssistantPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const conversationId = searchParams.get('c');

  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const statusResource = useAsyncData(async () => aiApi.status(), 'ai-status');
  const listResource = useAsyncData(
    async () => (await aiApi.conversations()).conversations,
    'ai-conversations',
  );
  const activeResource = useAsyncData(
    async () =>
      conversationId
        ? (await aiApi.conversation(conversationId)).conversation
        : null,
    `ai-conversation:${conversationId ?? 'none'}`,
  );

  const conversations = listResource.data ?? [];
  const status = statusResource.data;

  useEffect(() => {
    if (activeResource.data) {
      setMessages(activeResource.data.messages);
      setError(null);
    } else if (!conversationId) {
      setMessages([]);
      setError(null);
    }
  }, [activeResource.data, conversationId]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending]);

  const suggestions = useMemo(
    () =>
      ASSISTANT_SUGGESTIONS.filter((suggestion) =>
        suggestion.roles.some((role) => role === user?.role),
      ).slice(0, 3),
    [user?.role],
  );

  function selectConversation(id: string) {
    setSearchParams({ c: id });
    setError(null);
  }

  function startNewConversation() {
    setSearchParams({});
    setMessages([]);
    setDraft('');
    setError(null);
    window.requestAnimationFrame(() => composerRef.current?.focus());
  }

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    const wasNew = !conversationId;
    setSending(true);
    setError(null);
    setDraft('');

    try {
      let activeId = conversationId;
      if (!activeId) {
        const created = await aiApi.createConversation(trimmed.slice(0, 60));
        activeId = created.conversation.id;
        setSearchParams({ c: activeId }, { replace: true });
      }

      const response = await aiApi.sendMessage(activeId, trimmed);
      setMessages((previous) =>
        wasNew
          ? [response.userMessage, response.assistantMessage]
          : [...previous, response.userMessage, response.assistantMessage],
      );
      listResource.reload();
      window.requestAnimationFrame(() => composerRef.current?.focus());
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error('The assistant could not respond.'));
      setDraft(trimmed);
    } finally {
      setSending(false);
    }
  }

  async function deleteConversation() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await aiApi.deleteConversation(deleteTarget.id);
      if (deleteTarget.id === conversationId) {
        setSearchParams({});
        setMessages([]);
      }
      setDeleteTarget(null);
      listResource.reload();
      toast({ title: 'Conversation deleted', tone: 'success' });
    } catch (caught) {
      toast({
        title: 'Could not delete the conversation',
        description: caught instanceof Error ? caught.message : undefined,
        tone: 'error',
      });
    } finally {
      setDeleting(false);
    }
  }

  const activeLoading = Boolean(conversationId) && activeResource.loading;
  const modeLabel =
    status?.mode === 'provider'
      ? 'AI provider connected'
      : 'Local deterministic assistant';

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col bg-paper-50">
      <div className="border-b border-paper-200 bg-white/60">
        <div className="mx-auto flex w-full max-w-[90rem] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700">
              <Sparkles aria-hidden="true" size={19} />
            </span>
            <div>
              <h1 className="font-display text-lg font-semibold text-navy-900">
                Marketplace assistant
              </h1>
              <p className="text-[11px] text-ink-500">
                Reads the real marketplace. Drafts only. Never acts for you.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={status?.mode === 'provider' ? 'teal' : 'amber'}>{modeLabel}</Badge>
            <Button variant="secondary" size="sm" onClick={startNewConversation}>
              <Plus aria-hidden="true" size={14} />
              New conversation
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[90rem] flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="hidden min-h-0 flex-col border-r border-paper-200 bg-white/50 lg:flex">
          <div className="flex items-center gap-2 border-b border-paper-100 px-4 py-3">
            <History aria-hidden="true" size={15} className="text-ink-500" />
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
              Conversations
            </p>
            <span className="ml-auto text-[11px] tabular text-ink-500">{conversations.length}</span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {listResource.loading ? (
              <div className="space-y-2 p-2">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="rounded-xl p-2">
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="mt-2 h-3 w-full" />
                  </div>
                ))}
              </div>
            ) : listResource.error ? (
              <div className="p-2">
                <p className="text-xs leading-5 text-rose-600">
                  {listResource.error.message}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-2"
                  onClick={listResource.reload}
                >
                  Retry
                </Button>
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-3">
                <p className="text-xs leading-5 text-ink-500">
                  No conversations yet. Ask about projects, budgets, or drafting a brief.
                </p>
              </div>
            ) : (
              <ul className="space-y-1">
                {conversations.map((conversation) => {
                  const selected = conversation.id === conversationId;
                  return (
                    <li key={conversation.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => selectConversation(conversation.id)}
                        className={`w-full rounded-xl px-3 py-2.5 pr-9 text-left transition ${
                          selected
                            ? 'bg-navy-900 text-white'
                            : 'text-ink-700 hover:bg-paper-100'
                        }`}
                      >
                        <span className="block truncate text-xs font-semibold">
                          {conversation.title}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[10px] ${
                            selected ? 'text-paper-100/60' : 'text-ink-500'
                          }`}
                        >
                          {conversation.preview?.content ?? 'No messages yet'}
                        </span>
                        <span
                          className={`mt-1 block text-[9px] ${
                            selected ? 'text-paper-100/50' : 'text-ink-500'
                          }`}
                        >
                          {formatRelative(conversation.updatedAt)} ·{' '}
                          {pluralize(conversation.messageCount, 'message')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(conversation)}
                        className={`absolute right-1.5 top-2 rounded-full p-1.5 opacity-0 transition focus:opacity-100 group-hover:opacity-100 ${
                          selected
                            ? 'text-paper-100/70 hover:bg-white/10 hover:text-white'
                            : 'text-ink-500 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                        aria-label={`Delete conversation ${conversation.title}`}
                      >
                        <Trash2 aria-hidden="true" size={13} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-paper-100 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">
              Draft shortcuts
            </p>
            <div className="mt-2 space-y-1">
              {user?.role === 'CLIENT' ? (
                <Link
                  to="/dashboard/projects/new"
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                >
                  Draft a project brief <ArrowRight aria-hidden="true" size={11} />
                </Link>
              ) : null}
              {user?.role === 'FREELANCER' ? (
                <>
                  <Link
                    to="/settings"
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                  >
                    Draft a profile summary <ArrowRight aria-hidden="true" size={11} />
                  </Link>
                  <Link
                    to="/projects"
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                  >
                    Find a project to draft for <ArrowRight aria-hidden="true" size={11} />
                  </Link>
                </>
              ) : null}
              {user?.role === 'ADMIN' ? (
                <Link
                  to="/admin"
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                >
                  Open admin console <ArrowRight aria-hidden="true" size={11} />
                </Link>
              ) : null}
            </div>
            <p className="mt-2 flex items-start gap-1.5 px-2 text-[10px] leading-4 text-ink-500">
              <ShieldCheck aria-hidden="true" size={11} className="mt-0.5 shrink-0" />
              Draft tools open the relevant form. Generate there, review, and submit yourself.
            </p>
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          {conversations.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto border-b border-paper-100 bg-white/40 px-3 py-2 no-scrollbar lg:hidden">
              {conversations.slice(0, 8).map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => selectConversation(conversation.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                    conversation.id === conversationId
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : 'border-paper-200 bg-white text-ink-600'
                  }`}
                >
                  {conversation.title.length > 34
                    ? `${conversation.title.slice(0, 32)}…`
                    : conversation.title}
                </button>
              ))}
            </div>
          ) : null}

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-7">
            <div className="mx-auto max-w-3xl">
              {activeLoading ? (
                <div className="space-y-5" role="status" aria-label="Loading conversation">
                  <div className="flex gap-3">
                    <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="mt-2 h-4 w-1/2" />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Skeleton className="h-10 w-1/2 rounded-2xl" />
                  </div>
                </div>
              ) : messages.length === 0 ? (
                <WelcomePanel
                  name={user?.name}
                  suggestions={suggestions}
                  onSuggestion={sendMessage}
                  disabled={sending}
                />
              ) : (
                <div className="space-y-6">
                  {messages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                  {sending ? (
                    <div className="flex items-start gap-3" role="status" aria-label="Assistant is thinking">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700">
                        <Bot aria-hidden="true" size={15} />
                      </span>
                      <div className="rounded-2xl rounded-tl-md border border-paper-200 bg-white px-4 py-3 shadow-card">
                        <span className="flex items-center gap-1">
                          {[0, 150, 300].map((delay) => (
                            <span
                              key={delay}
                              className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-500"
                              style={{ animationDelay: `${delay}ms` }}
                            />
                          ))}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {error ? (
                <div className="mt-5">
                  <ErrorState
                    error={error}
                    title="The assistant could not answer"
                    onRetry={draft.trim() ? () => sendMessage(draft) : undefined}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <div className="border-t border-paper-200 bg-white/70 px-4 py-3 sm:px-6">
            <form
              className="mx-auto max-w-3xl"
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage(draft);
              }}
            >
              <div className="flex items-end gap-2 rounded-2xl border border-paper-200 bg-white p-2 shadow-card focus-within:border-teal-500 focus-within:ring-[3px] focus-within:ring-teal-500/20">
                <textarea
                  ref={composerRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value.slice(0, 4000))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  rows={2}
                  placeholder={
                    user?.role === 'CLIENT'
                      ? 'Ask about budgets, skills, or shaping a brief…'
                      : 'Ask about projects that fit your skills, or how to approach a proposal…'
                  }
                  aria-label="Message the marketplace assistant"
                  className="max-h-40 min-h-[52px] flex-1 resize-y border-0 bg-transparent px-2.5 py-2 text-sm leading-6 text-ink-900 placeholder:text-ink-500/70 focus:outline-none"
                />
                <Button
                  type="submit"
                  size="sm"
                  loading={sending}
                  disabled={!draft.trim()}
                  aria-label="Send message"
                >
                  <Send aria-hidden="true" size={15} />
                  Send
                </Button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-[10px] text-ink-500">
                  Enter to send · Shift+Enter for a new line · {draft.length}/4,000
                </p>
                <p className="flex items-center gap-1 text-[10px] text-ink-500">
                  <ShieldCheck aria-hidden="true" size={11} />
                  The assistant cannot publish, apply, or accept.
                </p>
              </div>
            </form>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this conversation?"
        description="The transcript will be removed permanently. Drafts you already inserted into forms are unaffected."
        confirmLabel="Delete conversation"
        cancelLabel="Keep conversation"
        tone="danger"
        loading={deleting}
        onConfirm={deleteConversation}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function WelcomePanel({
  name,
  suggestions,
  onSuggestion,
  disabled,
}: {
  name?: string;
  suggestions: ReadonlyArray<{ title: string; prompt: string }>;
  onSuggestion: (prompt: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="py-4">
      <Card className="border-teal-100 bg-gradient-to-br from-white to-teal-50/40 p-6 sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-50 text-teal-700">
          <Sparkles aria-hidden="true" size={23} />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em] text-navy-900">
          {name ? `Hello, ${name.split(' ')[0]}.` : 'How can I help?'}
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-600">
          I can search live projects, explain the marketplace, and draft a brief, profile summary,
          or proposal. I read real records. I never invent a project, and I never submit anything
          for you.
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.title}
              type="button"
              disabled={disabled}
              onClick={() => onSuggestion(suggestion.prompt)}
              className="rounded-xl border border-paper-200 bg-white p-3 text-left transition hover:border-teal-400 hover:bg-teal-50/40 disabled:opacity-50"
            >
              <span className="block text-xs font-semibold text-navy-900">{suggestion.title}</span>
              <span className="mt-1 block text-[11px] leading-5 text-ink-500">
                {suggestion.prompt}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: Compass,
            title: 'Live discovery',
            body: 'Searches only open projects that exist in the database.',
          },
          {
            icon: MessageSquare,
            title: 'Stored context',
            body: 'Each conversation is saved to your account, private to you.',
          },
          {
            icon: ShieldCheck,
            title: 'Read and draft only',
            body: 'No publishing, applying, accepting, or messaging on your behalf.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-xl border border-paper-200 bg-white/70 p-3.5"
          >
            <item.icon aria-hidden="true" size={15} className="text-teal-700" />
            <p className="mt-2 text-xs font-semibold text-navy-900">{item.title}</p>
            <p className="mt-1 text-[11px] leading-5 text-ink-500">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: AiMessage }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'USER';

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard permission may be denied; leave the draft visible for manual copy.
    }
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%]">
          <div className="rounded-2xl rounded-tr-md bg-navy-900 px-4 py-3 text-sm leading-6 text-white shadow-card">
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
          <p className="mt-1 text-right text-[10px] text-ink-500">
            You · {formatRelative(message.createdAt)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700">
        <Bot aria-hidden="true" size={15} />
      </span>
      <div className="min-w-0 max-w-[88%]">
        <div className="rounded-2xl rounded-tl-md border border-paper-200 bg-white px-4 py-3 shadow-card">
          <RichText content={message.content} className="text-sm leading-7 text-ink-700" />
        </div>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="text-[10px] text-ink-500">
            Handshake assistant · {formatRelative(message.createdAt)}
            {message.mode === 'LOCAL'
              ? ' · local draft'
              : message.mode === 'PROVIDER'
                ? ' · AI provider'
                : ''}
          </p>
          <button
            type="button"
            onClick={() => void copyMessage()}
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium text-ink-500 transition hover:bg-paper-100 hover:text-ink-700"
            aria-label={copied ? 'Draft copied' : 'Copy draft'}
          >
            {copied ? (
              <Check aria-hidden="true" size={11} className="text-teal-700" />
            ) : (
              <Copy aria-hidden="true" size={11} />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
}
