import { Link, Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../lib/types';
import { buttonClasses, Card, Skeleton } from '../components/ui';
import { isInternalPath } from '../lib/format';

export function roleHome(role: Role): string {
  return role === 'ADMIN' ? '/admin' : '/dashboard';
}

export function RouteLoading({ message = 'Loading…' }: { message?: string }) {
  return (
    <div className="container-handshake py-10" role="status" aria-live="polite">
      <p className="sr-only">{message}</p>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-9 w-2/3 max-w-md" />
      <Skeleton className="mt-3 h-4 w-full max-w-lg" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Card key={item} className="p-6">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="mt-4 h-5 w-4/5" />
            <Skeleton className="mt-2 h-5 w-3/5" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-2/3" />
            <Skeleton className="mt-6 h-8 w-28" />
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ForbiddenPage({
  title = 'You do not have access to this page',
  description = 'Your account role does not include this action. If you followed a link from elsewhere, head back to your dashboard to continue.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="container-handshake py-16">
      <Card className="mx-auto max-w-xl p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-700">
          <ShieldAlert aria-hidden="true" size={26} />
        </span>
        <h1 className="mt-5 font-display text-2xl font-semibold text-navy-900">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-ink-600">{description}</p>
        <Link to="/dashboard" className={buttonClasses({ className: 'mt-6' })}>
          Go to dashboard
        </Link>
      </Card>
    </div>
  );
}

export function RequireAuth({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: Role[];
}) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <RouteLoading message="Checking your session…" />;
  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (roles && !roles.includes(user.role)) return <ForbiddenPage />;
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get('next');

  if (status === 'loading') return <RouteLoading message="Checking your session…" />;
  if (user) return <Navigate to={isInternalPath(next) ? next : roleHome(user.role)} replace />;
  return <>{children}</>;
}
