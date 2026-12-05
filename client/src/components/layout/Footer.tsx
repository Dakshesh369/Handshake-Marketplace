import { Link } from 'react-router-dom';
import { LockKeyhole, Sparkles } from 'lucide-react';
import { Brand } from './Brand';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-paper-200 bg-navy-900 text-paper-100">
      <div className="container-handshake grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Brand inverted />
          <p className="mt-4 font-display text-sm font-semibold tracking-[-0.01em] text-paper-50">
            Post Work. Find Work. Shake On It.
          </p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-paper-100/70">
            A calmer marketplace for clear briefs, considered proposals, and work worth doing.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-paper-100/80">
            <LockKeyhole aria-hidden="true" size={12} className="text-teal-400" />
            Server-owned sessions · HttpOnly cookies
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-paper-100/50">
            Marketplace
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link to="/projects" className="text-paper-100/80 transition hover:text-white">
                Browse projects
              </Link>
            </li>
            <li>
              <Link to="/register?role=FREELANCER" className="text-paper-100/80 transition hover:text-white">
                Find freelance work
              </Link>
            </li>
            <li>
              <Link to="/register?role=CLIENT" className="text-paper-100/80 transition hover:text-white">
                Hire a freelancer
              </Link>
            </li>
            <li>
              <Link to="/assistant" className="inline-flex items-center gap-1.5 text-paper-100/80 transition hover:text-white">
                Marketplace assistant
                <Sparkles aria-hidden="true" size={12} className="text-teal-400" />
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-paper-100/50">
            Trust &amp; safety
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-paper-100/70">
            <li>Role and ownership checks on every private action.</li>
            <li>The assistant can read and draft, never publish or apply.</li>
            <li>Secrets stay on the server; the browser receives no API keys.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-handshake flex flex-col items-start justify-between gap-2 py-5 text-xs text-paper-100/50 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Handshake. A demonstration marketplace.</p>
          <p>Built with React, Express, PostgreSQL, and Prisma.</p>
        </div>
      </div>
    </footer>
  );
}
