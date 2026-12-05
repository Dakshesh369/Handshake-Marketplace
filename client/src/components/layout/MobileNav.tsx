import { NavLink } from 'react-router-dom';
import { Compass, House, LayoutDashboard, LogIn, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function MobileNav() {
  const { user } = useAuth();
  const dashboardPath = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  const items = [
    { to: '/', label: 'Home', icon: House, end: true },
    { to: '/projects', label: 'Projects', icon: Compass, end: false },
    { to: '/assistant', label: 'Assistant', icon: Sparkles, end: false },
    user
      ? { to: dashboardPath, label: 'Dashboard', icon: LayoutDashboard, end: false }
      : { to: '/login', label: 'Log in', icon: LogIn, end: false },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-paper-200 bg-paper-50/95 backdrop-blur-md md:hidden"
    >
      <div className="grid grid-cols-4">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 pb-1 pt-2 text-[10px] font-semibold transition ${
                isActive ? 'text-teal-700' : 'text-ink-500 hover:text-navy-900'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`grid h-7 w-10 place-items-center rounded-full transition ${
                    isActive ? 'bg-teal-50' : ''
                  }`}
                >
                  <Icon aria-hidden="true" size={19} />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
