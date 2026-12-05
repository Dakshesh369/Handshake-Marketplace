import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { MobileNav } from './MobileNav';
import { AssistantWidget } from '../assistant/AssistantWidget';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const element = document.getElementById(hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
}

export function AppShell() {
  const { pathname } = useLocation();
  const isAssistant = pathname === '/assistant';
  const isAuthPage = pathname === '/login' || pathname === '/register';

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[120] focus:rounded-full focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <ScrollToTop />
      <Header />
      <main
        id="main-content"
        className={`flex-1 ${isAssistant ? '' : 'pb-24 md:pb-0'} ${
          isAuthPage ? '' : 'pt-8 sm:pt-10'
        }`}
      >
        <Outlet />
      </main>
      {!isAssistant && !isAuthPage ? <Footer /> : null}
      {!isAssistant && !isAuthPage ? <MobileNav /> : null}
      {!isAssistant && !isAuthPage ? <AssistantWidget /> : null}
    </div>
  );
}
