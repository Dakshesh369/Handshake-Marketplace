import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  FileText,
  Inbox,
  MessageSquare,
  PartyPopper,
  XCircle,
} from 'lucide-react';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../context/ToastContext';
import { notificationsApi } from '../lib/endpoints';
import { formatRelative, NOTIFICATION_LABELS } from '../lib/format';
import type { NotificationItem, NotificationType } from '../lib/types';
import {
  Badge,
  Button,
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Tabs,
} from '../components/ui';

function decodeApplicationServerKey(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = window.atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

const ICONS: Record<NotificationType, typeof Bell> = {
  PROPOSAL_RECEIVED: MessageSquare,
  PROPOSAL_ACCEPTED: CheckCircle2,
  PROPOSAL_REJECTED: XCircle,
  PROJECT_COMPLETED: PartyPopper,
  PROJECT_CANCELLED: Ban,
  MESSAGE_RECEIVED: MessageSquare,
  SYSTEM: FileText,
};

const TONES: Record<NotificationType, string> = {
  PROPOSAL_RECEIVED: 'bg-amber-50 text-amber-700',
  PROPOSAL_ACCEPTED: 'bg-teal-50 text-teal-700',
  PROPOSAL_REJECTED: 'bg-rose-50 text-rose-600',
  PROJECT_COMPLETED: 'bg-teal-50 text-teal-700',
  PROJECT_CANCELLED: 'bg-rose-50 text-rose-600',
  MESSAGE_RECEIVED: 'bg-teal-50 text-teal-700',
  SYSTEM: 'bg-navy-900/[0.06] text-navy-800',
};

function NotificationRow({
  item,
  onOpen,
  onMarkRead,
  marking,
}: {
  item: NotificationItem;
  onOpen: (item: NotificationItem) => void;
  onMarkRead: (item: NotificationItem) => void;
  marking: boolean;
}) {
  const Icon = ICONS[item.type];
  return (
    <li
      className={`flex flex-wrap items-start gap-4 px-5 py-4 transition sm:px-6 ${
        item.read ? '' : 'bg-teal-50/30'
      }`}
    >
      <span className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[item.type]}`}>
        <Icon aria-hidden="true" size={18} />
      </span>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="min-w-0 flex-1 text-left"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-navy-900">
            {item.title}
          </span>
          <Badge tone={item.read ? 'muted' : 'teal'}>
            {item.read ? NOTIFICATION_LABELS[item.type] : 'Unread'}
          </Badge>
        </span>
        <span className="mt-1 block text-sm leading-6 text-ink-600">{item.body}</span>
        <span className="mt-1.5 block text-[11px] text-ink-500">
          {formatRelative(item.createdAt)}
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-2 self-center">
        {item.link ? (
          <Link
            to={item.link}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            onClick={() => {
              if (!item.read) onMarkRead(item);
            }}
          >
            Open
          </Link>
        ) : null}
        {!item.read ? (
          <Button
            variant="ghost"
            size="sm"
            loading={marking}
            onClick={() => onMarkRead(item)}
          >
            Mark read
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function NotificationsPage() {
  const resource = useAsyncData(
    async () => notificationsApi.list(50),
    'notifications-page',
  );
  const { toast } = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const pushSupported =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'PushManager' in window &&
    'serviceWorker' in navigator;

  useEffect(() => {
    const refresh = () => resource.reload();
    window.addEventListener('handshake:notification-received', refresh);
    return () => window.removeEventListener('handshake:notification-received', refresh);
  }, [resource.reload]);

  useEffect(() => {
    if (!pushSupported || Notification.permission !== 'granted') return;
    let active = true;
    navigator.serviceWorker
      .getRegistration('/')
      .then((registration) => registration?.pushManager.getSubscription())
      .then((subscription) => {
        if (active) setPushEnabled(subscription !== null && subscription !== undefined);
      })
      .catch((error: unknown) => {
        if (active) {
          toast({
            title: 'Could not check phone notification settings',
            description: error instanceof Error ? error.message : undefined,
            tone: 'error',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [pushSupported, toast]);

  const notifications = resource.data?.notifications ?? [];
  const unreadCount = resource.data?.unreadCount ?? 0;

  const filtered = useMemo(
    () => notifications.filter((item) => filter === 'ALL' || !item.read),
    [notifications, filter],
  );

  function syncUnread(next: NotificationItem[]) {
    window.dispatchEvent(new Event('handshake:notifications-changed'));
    if (resource.data) {
      resource.setData({
        notifications: next,
        unreadCount: next.filter((item) => !item.read).length,
      });
    }
  }

  async function markRead(item: NotificationItem) {
    if (item.read) return;
    setMarkingId(item.id);
    try {
      await notificationsApi.markRead(item.id);
      syncUnread(
        notifications.map((notification) =>
          notification.id === item.id
            ? { ...notification, read: true, readAt: new Date().toISOString() }
            : notification,
        ),
      );
    } catch (error) {
      toast({
        title: 'Could not mark the notification as read',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setMarkingId(null);
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      syncUnread(
        notifications.map((item) => ({
          ...item,
          read: true,
          readAt: item.readAt ?? new Date().toISOString(),
        })),
      );
      toast({ title: 'All notifications marked as read', tone: 'success' });
    } catch (error) {
      toast({
        title: 'Could not mark notifications as read',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setMarkingAll(false);
    }
  }

  function openNotification(item: NotificationItem) {
    if (!item.read) void markRead(item);
    if (item.link) navigate(item.link);
  }

  async function togglePhoneNotifications() {
    setPushBusy(true);
    try {
      if (!pushSupported) {
        throw new Error('This browser does not support push notifications.');
      }
      if (!window.isSecureContext) {
        throw new Error('Phone notifications require a secure HTTPS connection.');
      }

      if (pushEnabled) {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await notificationsApi.removePushSubscription(subscription.endpoint);
          const unsubscribed = await subscription.unsubscribe();
          if (!unsubscribed) throw new Error('The browser could not disable push for this device.');
        }
        setPushEnabled(false);
        toast({ title: 'Phone notifications disabled', tone: 'success' });
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error(
          permission === 'denied'
            ? 'Notifications are blocked in your browser settings. Allow them for Handshake, then try again.'
            : 'Allow notifications to receive Handshake updates on this device.',
        );
      }

      const { publicKey } = await notificationsApi.pushPublicKey();
      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeApplicationServerKey(publicKey),
        }));
      const serialized = subscription.toJSON();
      if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys.auth) {
        throw new Error('The browser returned an incomplete push subscription.');
      }
      await notificationsApi.savePushSubscription({
        endpoint: serialized.endpoint,
        keys: {
          p256dh: serialized.keys.p256dh,
          auth: serialized.keys.auth,
        },
      });
      setPushEnabled(true);
      toast({ title: 'Phone notifications enabled', tone: 'success' });
    } catch (error) {
      toast({
        title: pushEnabled
          ? 'Could not disable phone notifications'
          : 'Could not enable phone notifications',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setPushBusy(false);
    }
  }

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Your activity"
        title="Notifications"
        description="Proposal decisions, project changes, and account updates. Mark everything read when you are caught up."
        actions={
          <>
            {unreadCount > 0 ? (
              <Button variant="secondary" loading={markingAll} onClick={markAllRead}>
                <CheckCheck aria-hidden="true" size={15} />
                Mark all read
              </Button>
            ) : null}
            <Link to="/dashboard" className={buttonClasses({ variant: 'ghost' })}>
              Back to dashboard
            </Link>
          </>
        }
      />

      <Card className="mt-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
            {pushEnabled ? (
              <Bell aria-hidden="true" size={18} />
            ) : (
              <BellOff aria-hidden="true" size={18} />
            )}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-navy-900">Phone notifications</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-600">
              {pushSupported
                ? 'Get project and proposal updates even when Handshake is not open. On iPhone or iPad, add Handshake to your Home Screen first (iOS/iPadOS 16.4 or later).'
                : 'This browser does not support system push notifications. In-app updates still work while Handshake is open.'}
            </p>
          </div>
        </div>
        {pushSupported ? (
          <Button
            variant={pushEnabled ? 'secondary' : 'primary'}
            loading={pushBusy}
            onClick={togglePhoneNotifications}
          >
            {pushEnabled ? 'Disable on this device' : 'Enable on this device'}
          </Button>
        ) : null}
      </Card>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          items={[
            { value: 'ALL', label: 'All', count: notifications.length },
            { value: 'UNREAD', label: 'Unread', count: unreadCount },
          ]}
          value={filter}
          onChange={setFilter}
          label="Filter notifications"
        />
        <p className="text-xs text-ink-500">
          Showing the 50 most recent notifications.
        </p>
      </div>

      <div className="mt-5">
        {resource.loading ? (
          <Card className="overflow-hidden">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="flex gap-4 border-b border-paper-100 px-5 py-5 last:border-0 sm:px-6">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="mt-2 h-4 w-full" />
                  <Skeleton className="mt-2 h-3 w-24" />
                </div>
              </div>
            ))}
          </Card>
        ) : resource.error ? (
          <ErrorState
            error={resource.error}
            title="We could not load your notifications"
            onRetry={resource.reload}
          />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Nothing here yet"
            description="When a proposal is received or a project changes, the update will appear here."
            action={
              <Link to="/projects" className={buttonClasses({ size: 'sm' })}>
                Browse projects
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={CheckCheck}
            title="You are all caught up"
            description="Every notification has been read. New activity will appear here."
            action={
              <button
                type="button"
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                onClick={() => setFilter('ALL')}
              >
                View all notifications
              </button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-paper-100">
              {filtered.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  onOpen={openNotification}
                  onMarkRead={markRead}
                  marking={markingId === item.id}
                />
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
