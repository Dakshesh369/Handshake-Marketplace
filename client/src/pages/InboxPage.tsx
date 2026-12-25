import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCheck,
  LockKeyhole,
  MessageSquare,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { chatApi } from '../lib/endpoints';
import { formatBudget, formatDateTime, formatRelative } from '../lib/format';
import type { ChatMessage, ProjectConversationSummary } from '../lib/types';
import {
  Avatar,
  Badge,
  Button,
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from '../components/ui';
import { ProposalStatusBadge } from '../components/StatusBadge';

export function InboxPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [conversations, setConversations] = useState<ProjectConversationSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<Error | null>(null);

  const [activeConversation, setActiveConversation] =
    useState<ProjectConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState<Error | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    setListError(null);
    try {
      const response = await chatApi.conversations();
      setConversations(response.conversations);
    } catch (error) {
      setListError(error instanceof Error ? error : new Error('Could not load conversations.'));
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (id: string) => {
    setThreadLoading(true);
    setThreadError(null);
    try {
      const response = await chatApi.messages(id);
      setActiveConversation(response.conversation);
      setMessages(response.messages);
      if (response.conversation.unreadCount > 0) {
        await chatApi.markRead(id);
        setConversations((prev) =>
          prev.map((item) => (item.id === id ? { ...item, unreadCount: 0 } : item)),
        );
        window.dispatchEvent(new Event('handshake:chat-changed'));
      }
    } catch (error) {
      setThreadError(error instanceof Error ? error : new Error('Could not load messages.'));
    } finally {
      setThreadLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!conversationId) {
      setActiveConversation(null);
      setMessages([]);
      setThreadError(null);
      return;
    }
    void loadThread(conversationId);
  }, [conversationId, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, conversationId]);

  useEffect(() => {
    function handleChatMessage(event: Event) {
      const detail = (event as CustomEvent<{ conversationId?: string }>).detail;
      void loadConversations();
      if (conversationId && detail?.conversationId === conversationId) {
        void loadThread(conversationId);
      }
    }
    function handleChatRead(event: Event) {
      const detail = (event as CustomEvent<{ conversationId?: string }>).detail;
      if (conversationId && detail?.conversationId === conversationId) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.senderId === user?.id && !msg.readAt
              ? { ...msg, readAt: new Date().toISOString() }
              : msg,
          ),
        );
      }
    }
    window.addEventListener('handshake:chat-message', handleChatMessage);
    window.addEventListener('handshake:chat-read', handleChatRead);
    return () => {
      window.removeEventListener('handshake:chat-message', handleChatMessage);
      window.removeEventListener('handshake:chat-read', handleChatRead);
    };
  }, [conversationId, loadConversations, loadThread, user?.id]);

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (!conversationId || !activeConversation?.canSend) return;
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    try {
      const response = await chatApi.sendMessage(conversationId, text);
      setDraft('');
      setMessages((prev) => [...prev, response.message]);
      setConversations((prev) => {
        const updated = prev.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                updatedAt: response.message.sentAt,
                lastMessage: {
                  id: response.message.id,
                  text: response.message.text,
                  senderId: response.message.senderId,
                  sentAt: response.message.sentAt,
                  readAt: response.message.readAt,
                },
              }
            : item,
        );
        return [...updated].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });
    } catch (error) {
      toast({
        title: 'Could not send message',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="container-handshake py-8">
      <PageHeader
        eyebrow="Messages"
        title="Inbox"
        description="Private proposal threads between project clients and freelancers."
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        <Card className={`overflow-hidden ${conversationId ? 'hidden lg:block' : 'block'}`}>
          <div className="border-b border-paper-100 px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">
              Conversations
            </h2>
          </div>

          {listLoading ? (
            <div className="space-y-3 p-4">
              {[0, 1, 2].map((item) => (
                <div key={item} className="space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : listError ? (
            <div className="p-4">
              <ErrorState
                error={listError}
                title="Could not load inbox"
                onRetry={loadConversations}
              />
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-navy-900">No proposal chats yet</p>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Open a chat from any project proposal to start messaging.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-paper-100">
              {conversations.map((item) => {
                const selected = item.id === conversationId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/inbox/${item.id}`)}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-paper-50 ${
                        selected ? 'bg-teal-50/60' : ''
                      }`}
                    >
                      <Avatar name={item.otherParty.name} src={item.otherParty.avatarUrl} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-navy-900">
                            {item.otherParty.name}
                          </span>
                          {item.unreadCount > 0 ? (
                            <Badge tone="teal">{item.unreadCount}</Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-xs font-medium text-ink-600">
                          {item.project.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-500">
                          {item.lastMessage ? item.lastMessage.text : 'No messages yet'}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className={`flex min-h-[28rem] flex-col overflow-hidden ${!conversationId ? 'hidden lg:flex' : 'flex'}`}>
          {!conversationId ? (
            <div className="grid flex-1 place-items-center p-8">
              <EmptyState
                icon={MessageSquare}
                title="Select a conversation"
                description="Choose a proposal thread on the left, or start one from a project's proposals page."
                action={
                  <Link to="/projects" className={buttonClasses({ size: 'sm', variant: 'secondary' })}>
                    Browse projects
                  </Link>
                }
              />
            </div>
          ) : threadLoading && !activeConversation ? (
            <div className="space-y-4 p-6">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-16 w-3/4" />
              <Skeleton className="ml-auto h-16 w-2/3" />
            </div>
          ) : threadError ? (
            <div className="p-6">
              <ErrorState
                error={threadError}
                title="Could not open this conversation"
                onRetry={() => loadThread(conversationId)}
              />
            </div>
          ) : activeConversation ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-100 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/inbox')}
                    className="grid h-8 w-8 place-items-center rounded-full text-ink-600 hover:bg-paper-100 lg:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft aria-hidden="true" size={16} />
                  </button>
                  <Avatar
                    name={activeConversation.otherParty.name}
                    src={activeConversation.otherParty.avatarUrl}
                    size={40}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {activeConversation.otherParty.name}
                    </p>
                    <Link
                      to={`/projects/${activeConversation.project.id}`}
                      className="block truncate text-xs text-teal-700 hover:underline"
                    >
                      {activeConversation.project.title}
                    </Link>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-ink-600">
                    {formatBudget(
                      activeConversation.proposal.bidAmountCents,
                      activeConversation.proposal.bidAmountCents,
                      activeConversation.project.currency,
                    )}
                  </span>
                  <ProposalStatusBadge status={activeConversation.proposal.status} />
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-paper-50/40 p-5">
                {messages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-ink-500">
                    No messages yet. Say hello to discuss scope and next steps.
                  </p>
                ) : (
                  messages.map((message) => {
                    const isSelf = message.senderId === user?.id;
                    return (
                      <div
                        key={message.id}
                        className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 shadow-xs ${
                            isSelf
                              ? 'bg-navy-900 text-white'
                              : 'border border-paper-200 bg-white text-ink-900'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words text-sm leading-6">
                            {message.text}
                          </p>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-500">
                          <span title={formatDateTime(message.sentAt)}>
                            {formatRelative(message.sentAt)}
                          </span>
                          {isSelf && message.readAt ? (
                            <span className="inline-flex items-center gap-0.5 text-teal-700">
                              <CheckCheck aria-hidden="true" size={12} />
                              Read
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {activeConversation.canSend ? (
                <form
                  onSubmit={handleSend}
                  className="flex items-end gap-2 border-t border-paper-100 bg-white p-4"
                >
                  <label htmlFor="chat-message-input" className="sr-only">
                    Message
                  </label>
                  <textarea
                    id="chat-message-input"
                    rows={2}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        void handleSend(event);
                      }
                    }}
                    placeholder="Write a message..."
                    maxLength={4000}
                    className="min-h-[2.75rem] flex-1 resize-none rounded-xl border border-paper-200 bg-paper-50 px-3.5 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                  <Button type="submit" loading={sending} disabled={!draft.trim()}>
                    <Send aria-hidden="true" size={15} />
                    Send
                  </Button>
                </form>
              ) : (
                <div className="flex items-center gap-2 border-t border-paper-100 bg-paper-50 px-5 py-3.5 text-xs text-ink-600">
                  <LockKeyhole aria-hidden="true" size={14} className="shrink-0" />
                  Messaging is closed because this proposal was{' '}
                  {activeConversation.proposal.status === 'REJECTED' ? 'rejected' : 'withdrawn'}.
                  Message history remains available.
                </div>
              )}
            </>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
