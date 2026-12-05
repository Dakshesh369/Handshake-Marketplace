import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';
import { isInternalPath } from '../lib/format';
import { loginFormSchema, type LoginFormValues } from '../lib/validation';
import { roleHome } from '../components/guards';
import { AuthLayout } from '../components/layout/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { Badge, Button, FormError, Input } from '../components/ui';

const DEMO_ACCOUNTS = [
  { label: 'Client', name: 'Maya', email: 'maya@folio.test', password: 'Client123!' },
  { label: 'Freelancer', name: 'Dev', email: 'dev@folio.test', password: 'Freelance123!' },
  { label: 'Admin', name: 'Ana', email: 'admin@folio.test', password: 'Admin123!' },
] as const;

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formError, setFormError] = useState<ApiError | Error | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);
    try {
      const user = await login(values);
      toast({
        title: `Welcome back, ${user.name.split(' ')[0]}`,
        description: 'Your session is active and secure.',
        tone: 'success',
      });
      const next = searchParams.get('next');
      navigate(isInternalPath(next) ? next : roleHome(user.role), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        // Field errors are rare on login, but map them if provided.
        setFormError(error);
      }
      setFormError(error instanceof Error ? error : new Error('Could not sign in.'));
    }
  }

  function useDemoAccount(account: (typeof DEMO_ACCOUNTS)[number]) {
    setValue('email', account.email, { shouldValidate: true });
    setValue('password', account.password, { shouldValidate: true });
    clearErrors();
    setFormError(null);
    toast({
      title: `${account.label} demo filled in`,
      description: 'Review the fields, then choose Log in.',
      tone: 'info',
    });
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Log in to Handshake"
      description="Pick up your projects, proposals, and conversations exactly where you left them."
      asideTitle="A quieter place to get good work done."
      asideBody="Handshake keeps the brief, the proposal, and the decision in one calm workspace. No noisy feeds, no hidden matching."
      points={[
        'Live project briefs, never placeholder listings.',
        'Proposals with real context and a clear decision trail.',
        'An assistant that can read and draft, but never act for you.',
      ]}
      footer={
        <p>
          New to Handshake?{' '}
          <Link to="/register" className="font-semibold text-teal-700 hover:text-teal-600">
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormError error={formError} />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" fullWidth loading={isSubmitting}>
          Log in
          <ArrowRight aria-hidden="true" size={15} />
        </Button>
      </form>

      <div className="mt-7 rounded-2xl border border-paper-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
            Demo accounts
          </p>
          <Badge tone="amber">Demo only</Badge>
        </div>
        <p className="mt-1.5 text-[11px] leading-5 text-ink-500">
          Seeded for this demonstration. Choose one to fill the form.
        </p>
        <div className="mt-3 grid gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => useDemoAccount(account)}
              className="flex items-center justify-between gap-3 rounded-xl border border-paper-100 bg-paper-50 px-3 py-2 text-left transition hover:border-teal-300 hover:bg-teal-50/50"
            >
              <span>
                <span className="block text-xs font-semibold text-ink-800">
                  {account.name} · {account.label}
                </span>
                <span className="block font-mono text-[10px] text-ink-500">{account.email}</span>
              </span>
              <span className="text-[10px] font-semibold text-teal-700">Use →</span>
            </button>
          ))}
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-4 text-ink-500">
          <ShieldCheck aria-hidden="true" size={12} className="mt-0.5 shrink-0" />
          Never reuse real credentials in a demo environment.
        </p>
      </div>
    </AuthLayout>
  );
}
