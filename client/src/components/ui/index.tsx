import {
  forwardRef,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import type { ApiError } from '../../lib/api';

export { RichText } from './RichText';

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

export type ButtonVariant = 'primary' | 'teal' | 'secondary' | 'danger' | 'ghost' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-navy-900 text-white shadow-sm hover:bg-navy-800',
  teal: 'bg-teal-600 text-white shadow-sm hover:bg-teal-700',
  secondary:
    'border border-paper-200 bg-white text-ink-700 hover:border-navy-900/30 hover:text-navy-900',
  danger:
    'border border-rose-500/40 bg-white text-rose-600 hover:border-rose-600 hover:bg-rose-600 hover:text-white',
  ghost: 'text-ink-600 hover:bg-paper-100 hover:text-navy-900',
  link: 'h-auto px-0 text-teal-700 underline-offset-4 hover:text-teal-600 hover:underline',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-sm',
};

export function buttonClasses(options: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  const { variant = 'primary', size = 'md', fullWidth = false, className = '' } = options;
  return [
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50',
    'disabled:pointer-events-none disabled:opacity-50',
    BUTTON_VARIANTS[variant],
    variant === 'link' ? 'text-sm' : BUTTON_SIZES[size],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    icon: Icon,
    iconPosition = 'left',
    className = '',
    children,
    disabled,
    ...props
  },
  ref,
) {
  const icon = Icon ? <Icon aria-hidden="true" size={16} /> : null;
  return (
    <button
      ref={ref}
      type={props.type ?? 'button'}
      className={buttonClasses({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 aria-hidden="true" size={16} className="animate-spin" /> : null}
      {!loading && iconPosition === 'left' ? icon : null}
      {children}
      {!loading && iconPosition === 'right' ? icon : null}
    </button>
  );
});

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

const CONTROL_BASE =
  'w-full rounded-xl border border-paper-200 bg-white text-sm text-ink-900 placeholder:text-ink-500/70 transition focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20 disabled:bg-paper-100 disabled:text-ink-500 aria-[invalid=true]:border-rose-500';

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

interface FieldShellProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
  labelAction?: ReactNode;
}

function FieldShell({ id, label, required, error, hint, children, labelAction }: FieldShellProps) {
  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-ink-900">
          {label}
          {required ? (
            <span className="ml-1 text-rose-600" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        {labelAction}
      </div>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-rose-600"
        >
          <AlertTriangle aria-hidden="true" size={13} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
  trailingAction?: ReactNode;
  labelAction?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    hint,
    prefix,
    suffix,
    trailingAction,
    labelAction,
    id,
    className = '',
    required,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const control = (
    <div className="relative">
      {prefix ? (
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-ink-500">
          {prefix}
        </span>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, error, hint)}
        className={`${CONTROL_BASE} h-11 ${prefix ? 'pl-8' : 'pl-3.5'} ${
          suffix || trailingAction ? 'pr-11' : 'pr-3.5'
        } ${className}`}
        {...props}
      />
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-ink-500">
          {suffix}
        </span>
      ) : null}
      {trailingAction ? (
        <span className="absolute inset-y-0 right-1.5 flex items-center">{trailingAction}</span>
      ) : null}
    </div>
  );

  return (
    <FieldShell id={inputId} label={label} required={required} error={error} hint={hint} labelAction={labelAction}>
      {control}
    </FieldShell>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
  labelAction?: ReactNode;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, labelAction, id, className = '', required, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <FieldShell id={inputId} label={label} required={required} error={error} hint={hint} labelAction={labelAction}>
      <textarea
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, error, hint)}
        className={`${CONTROL_BASE} min-h-[120px] resize-y px-3.5 py-3 leading-6 ${className}`}
        {...props}
      />
    </FieldShell>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, options, id, className = '', required, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <FieldShell id={inputId} label={label} required={required} error={error} hint={hint}>
      <div className="relative">
        <select
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, error, hint)}
          className={`${CONTROL_BASE} h-11 appearance-none pl-3.5 pr-10 ${className}`}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={16}
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-500"
        />
      </div>
    </FieldShell>
  );
});

/* ------------------------------------------------------------------ */
/* Badges, chips, avatar                                               */
/* ------------------------------------------------------------------ */

export type BadgeTone = 'teal' | 'navy' | 'amber' | 'rose' | 'muted';

const BADGE_TONES: Record<BadgeTone, string> = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  navy: 'bg-navy-900/[0.06] text-navy-800 ring-navy-900/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  muted: 'bg-paper-100 text-ink-500 ring-paper-200',
};

export function Badge({
  tone = 'muted',
  children,
  className = '',
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Chip({
  children,
  selected = false,
  onClick,
  className = '',
}: {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const classes = `inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
    selected
      ? 'border-teal-500 bg-teal-50 text-teal-700'
      : 'border-paper-200 bg-paper-100/70 text-ink-600'
  } ${onClick ? 'hover:border-teal-400 hover:text-teal-700' : ''} ${className}`;

  if (!onClick) return <span className={classes}>{children}</span>;
  return (
    <button type="button" onClick={onClick} className={classes} aria-pressed={selected}>
      {children}
    </button>
  );
}

const AVATAR_BACKGROUNDS = [
  'bg-[#DCEBE6] text-[#0B6955]',
  'bg-[#E8E1D2] text-[#6B4A17]',
  'bg-[#DDE5EF] text-[#1E3A5C]',
  'bg-[#F0DEE0] text-[#992F39]',
  'bg-[#E4E1F0] text-[#4C3B79]',
];

export function Avatar({
  name,
  src,
  size = 40,
  className = '',
}: {
  name: string;
  src?: string | null;
  size?: 24 | 28 | 32 | 40 | 44 | 48 | 64 | 80;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';
  const background =
    AVATAR_BACKGROUNDS[
      Math.abs([...name].reduce((total, character) => total + character.charCodeAt(0), 0)) %
        AVATAR_BACKGROUNDS.length
    ];
  const dimensions = { width: size, height: size, fontSize: Math.max(10, size * 0.34) };

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        style={dimensions}
        onError={() => setFailedSrc(src)}
        className={`shrink-0 rounded-full object-cover ring-1 ring-navy-900/5 ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={dimensions}
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ring-1 ring-navy-900/5 ${background} ${className}`}
    >
      {initials}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Layout primitives                                                   */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className = '',
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-paper-200 bg-white shadow-card ${
        hover ? 'transition duration-150 hover:-translate-y-0.5 hover:shadow-card-hover' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className = '',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="font-display text-2xl font-semibold tracking-[-0.01em] text-navy-900 sm:text-[1.75rem]">
          {title}
        </h2>
        {description ? <p className="mt-2 text-sm leading-6 text-ink-600">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-paper-200 pb-7">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl">
          {eyebrow ? (
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-navy-900 sm:text-4xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-600 sm:text-base">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'teal',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: 'teal' | 'navy' | 'amber' | 'rose';
}) {
  const tones = {
    teal: 'bg-teal-50 text-teal-700',
    navy: 'bg-navy-900/[0.06] text-navy-800',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
            {label}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold tabular text-navy-900">{value}</p>
          {hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}>
            <Icon aria-hidden="true" size={18} />
          </span>
        ) : null}
      </div>
    </Card>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between text-xs text-ink-500">
          <span>{label}</span>
          <span className="font-semibold tabular text-ink-700">{clamped}%</span>
        </div>
      ) : null}
      <div
        className="h-2 overflow-hidden rounded-full bg-paper-200"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Profile completeness'}
      >
        <div
          className="h-full rounded-full bg-teal-500 transition-[width] duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

export function Spinner({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <Loader2
      aria-hidden="true"
      size={size}
      className={`animate-spin ${className}`}
    />
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-paper-200/80 ${className}`} />;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = '',
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-paper-200 bg-paper-50/60 px-6 py-12 text-center ${className}`}
    >
      {Icon ? (
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-paper-100 text-ink-500">
          <Icon aria-hidden="true" size={22} />
        </span>
      ) : null}
      <h3 className="font-display text-lg font-semibold text-navy-900">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-md text-sm leading-6 text-ink-600">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  error,
  title = 'This page could not load',
  onRetry,
  className = '',
}: {
  error: ApiError | Error | null;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const message =
    error instanceof Error ? error.message : 'An unexpected error stopped this page from loading.';
  const requestId = error && 'requestId' in error ? (error.requestId as string | undefined) : undefined;

  return (
    <Card className={`border-rose-100 bg-rose-50/40 p-6 sm:p-8 ${className}`}>
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-rose-100 text-rose-600">
          <AlertTriangle aria-hidden="true" size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-navy-900">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-ink-700">{message}</p>
          {requestId ? (
            <p className="mt-2 break-all font-mono text-[11px] text-ink-500">
              Request ID: {requestId}
            </p>
          ) : null}
          {onRetry ? (
            <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

export function FormError({ error }: { error: ApiError | Error | null }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
    >
      <AlertTriangle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
      <span>{error.message}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pagination and tabs                                                 */
/* ------------------------------------------------------------------ */

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-paper-200 pt-5"
      aria-label="Pagination"
    >
      <p className="text-sm text-ink-500">
        Page <span className="font-semibold text-ink-900">{page}</span> of{' '}
        <span className="font-semibold text-ink-900">{totalPages}</span>
        <span className="hidden sm:inline"> · {total} results</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight aria-hidden="true" size={16} />
        </Button>
      </div>
    </nav>
  );
}

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label = 'Sections',
}: {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [],
    );
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (index < 0) return;
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else return;
    event.preventDefault();
    buttons[next]?.focus();
    const item = items[next];
    if (item) onChange(item.value);
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className="flex gap-1 overflow-x-auto rounded-full border border-paper-200 bg-white p-1 no-scrollbar"
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
              selected ? 'bg-navy-900 text-white' : 'text-ink-600 hover:bg-paper-100'
            }`}
          >
            {item.label}
            {item.count !== undefined ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular ${
                  selected ? 'bg-white/15 text-white' : 'bg-paper-100 text-ink-500'
                }`}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
