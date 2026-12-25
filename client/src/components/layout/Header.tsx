import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { chatApi, notificationsApi } from '../../lib/endpoints';
import { Avatar, buttonClasses, Skeleton } from '../ui';
import { Brand } from './Brand';

const navLinkClasses = ({ isActive }: { isActive: boolean }) =>
  `relative rounded-full px-3 py-2 text-sm font-medium transition ${
    isActive ? 'text-navy-900' : 'text-ink-600 hover:text-navy-900'
  }`;

function NavItem({ to, children, end = false }: { to: string; children: React.ReactNode; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={navLinkClasses}>
      {({ isActive }) => (
        <>
          {children}
          {isActive ? (
            <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-teal-500" />
          ) : null}
        </>
      )}
    </NavLink>
  );
}

export function Header() {
  const { user, status, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [chatUnread, setChatUnread] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      setChatUnread(0);
      return;
    }
    let active = true;
    const load = () => {
      notificationsApi
        .list(1)
        .then((response) => {
          if (active) setUnread(response.unreadCount);
        })
        .catch(() => undefined);
    };
    const loadChat = () => {
      chatApi
        .conversations()
        .then((response) => {
          if (active) setChatUnread(response.totalUnreadCount);
        })
        .catch(() => undefined);
    };
    const onNotification = () => {
      window.dispatchEvent(new Event('handshake:notifications-changed'));
      window.dispatchEvent(new Event('handshake:notification-received'));
    };
    const onChatMessage = (payload: { conversationId: string; proposalId: string; senderId: string }) => {
      loadChat();
      window.dispatchEvent(new CustomEvent('handshake:chat-message', { detail: payload }));
    };
    const onChatRead = (payload: { conversationId: string; readerId: string }) => {
      loadChat();
      window.dispatchEvent(new CustomEvent('handshake:chat-read', { detail: payload }));
    };
    load();
    loadChat();
    const source =
      typeof EventSource === 'undefined'
        ? null
        : notificationsApi.subscribe(onNotification, { onChatMessage, onChatRead });
    source?.addEventListener('open', () => {
      load();
      loadChat();
    });
    const interval = window.setInterval(() => {
      if (!source || source.readyState !== EventSource.OPEN) {
        load();
        loadChat();
      }
    }, 60_000);
    window.addEventListener('handshake:notifications-changed', load);
    window.addEventListener('handshake:chat-changed', loadChat);
    return () => {
      active = false;
      window.clearInterval(interval);
      source?.close();
      window.removeEventListener('handshake:notifications-changed', load);
      window.removeEventListener('handshake:chat-changed', loadChat);
    };
  }, [user]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const dashboardPath = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-paper-200/80 bg-paper-50/90 backdrop-blur-md">
      <div className="container-handshake flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-4 lg:gap-6">
          <Brand />
          <nav aria-label="Main navigation" className="hidden items-center gap-0.5 md:flex">
            <NavItem to="/projects">Browse projects</NavItem>
            <NavItem to="/assistant">
              <span className="inline-flex items-center gap-1.5">
                Assistant
                <Sparkles aria-hidden="true" size={13} className="text-teal-600" />
              </span>
            </NavItem>
            {user ? <NavItem to={dashboardPath}>Dashboard</NavItem> : null}
            {user ? (
              <NavItem to="/inbox">
                <span className="inline-flex items-center gap-1.5">
                  Inbox
                  {chatUnread > 0 ? (
                    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-teal-600 px-1 text-[10px] font-bold leading-none text-white">
                      {chatUnread > 9 ? '9+' : chatUnread}
                    </span>
                  ) : null}
                </span>
              </NavItem>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {status === 'loading' ? (
            <Skeleton className="h-9 w-24 rounded-full" />
          ) : user ? (
            <>
            {user ? (
              <Link
                to="/inbox"
                className="relative grid h-10 w-10 place-items-center rounded-full text-ink-600 transition hover:bg-paper-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 md:hidden"
                aria-label={chatUnread > 0 ? `Inbox, ${chatUnread} unread` : 'Inbox'}
              >
                <MessageSquare aria-hidden="true" size={19} />
                {chatUnread > 0 ? (
                  <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-teal-600 px-1 text-[9px] font-bold leading-none text-white">
                    {chatUnread > 9 ? '9+' : chatUnread}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <Link
                to="/notifications"
                className="relative grid h-10 w-10 place-items-center rounded-full text-ink-600 transition hover:bg-paper-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
              >
                <Bell aria-hidden="true" size={19} />
                {unread > 0 ? (
                  <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                ) : null}
              </Link>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((value) => !value)}
                  className="flex items-center gap-2 rounded-full border border-transparent py-1 pl-1 pr-2 transition hover:border-paper-200 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar name={user.name} src={user.avatarUrl} size={32} />
                  <span className="hidden max-w-28 truncate text-sm font-medium text-ink-700 sm:block">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    size={14}
                    className={`hidden text-ink-500 transition sm:block ${menuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {menuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+0.5rem)] w-64 overflow-hidden rounded-2xl border border-paper-200 bg-white p-1.5 shadow-[0_24px_60px_-20px_rgba(15,30,51,0.35)]"
                  >
                    <div className="px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-navy-900">{user.name}</p>
                      <p className="truncate text-xs text-ink-500">{user.email}</p>
                    </div>
                    <div className="my-1 h-px bg-paper-100" />
                    <Link
                      to={dashboardPath}
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-paper-50 hover:text-navy-900"
                    >
                      <LayoutDashboard aria-hidden="true" size={16} />
                      Dashboard
                    </Link>
                    <Link
                      to="/settings"
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-paper-50 hover:text-navy-900"
                    >
                      <Settings aria-hidden="true" size={16} />
                      Settings
                    </Link>
                    {user.role === 'ADMIN' ? (
                      <Link
                        to="/admin"
                        role="menuitem"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-paper-50 hover:text-navy-900"
                      >
                        <ShieldCheck aria-hidden="true" size={16} />
                        Admin console
                      </Link>
                    ) : null}
                    <div className="my-1 h-px bg-paper-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut aria-hidden="true" size={16} />
                      Log out
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-full px-3 py-2 text-sm font-medium text-ink-700 transition hover:text-navy-900 sm:block"
              >
                Log in
              </Link>
              <Link to="/register" className={buttonClasses({ size: 'sm' })}>
                Join Handshake
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
