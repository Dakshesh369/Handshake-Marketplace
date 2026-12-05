import type { ReactNode } from 'react';
import { CheckCircle2, LockKeyhole, Sparkles } from 'lucide-react';
import { Brand } from '../layout/Brand';

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
  asideTitle,
  asideBody,
  points,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
  asideTitle: string;
  asideBody: string;
  points: string[];
}) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
      <div className="relative flex items-center justify-center px-5 py-12 sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(30rem_24rem_at_20%_0%,rgba(20,158,130,0.08),transparent_60%)]"
        />
        <div className="w-full max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-navy-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-600">{description}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-sm text-ink-600">{footer}</div>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden bg-navy-900 p-12 text-paper-50 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(35rem_28rem_at_80%_0%,rgba(20,158,130,0.22),transparent_60%),radial-gradient(24rem_20rem_at_0%_100%,rgba(204,145,38,0.12),transparent_60%)]"
        />
        <div className="relative">
          <Brand inverted />
          <h2 className="mt-14 max-w-md font-display text-3xl font-semibold leading-tight tracking-[-0.02em]">
            {asideTitle}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-paper-100/65">{asideBody}</p>
          <ul className="mt-8 space-y-4">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm text-paper-100/80">
                <CheckCircle2 aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-teal-400" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-10 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-paper-100/70">
            <LockKeyhole aria-hidden="true" size={12} className="text-teal-400" />
            HttpOnly session cookie · no browser token
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-paper-100/70">
            <Sparkles aria-hidden="true" size={12} className="text-teal-400" />
            AI keys stay on the server
          </div>
        </div>
      </aside>
    </div>
  );
}
