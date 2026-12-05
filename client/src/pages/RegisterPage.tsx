import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Briefcase, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';
import { registerFormSchema, type RegisterFormValues } from '../lib/validation';
import { roleHome } from '../components/guards';
import { AuthLayout } from '../components/layout/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { Button, FormError, Input } from '../components/ui';

const ROLE_CARDS = [
  {
    value: 'CLIENT' as const,
    title: 'I am hiring',
    description: 'Publish briefs and review proposals.',
    icon: Briefcase,
  },
  {
    value: 'FREELANCER' as const,
    title: 'I am freelancing',
    description: 'Find work and build a profile.',
    icon: Compass,
  },
];

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'FREELANCER' ? 'FREELANCER' : 'CLIENT';
  const [formError, setFormError] = useState<ApiError | Error | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: initialRole,
    },
  });
  const role = watch('role');

  async function onSubmit(values: RegisterFormValues) {
    setFormError(null);
    try {
      const user = await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role,
      });
      toast({
        title: `Welcome to Handshake, ${user.name.split(' ')[0]}`,
        description:
          user.role === 'CLIENT'
            ? 'Your client account is ready. Start with a clear brief.'
            : 'Your freelancer account is ready. Complete your profile to stand out.',
        tone: 'success',
      });
      navigate(roleHome(user.role), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        if (error.fields.name?.[0]) setError('name', { message: error.fields.name[0] });
        if (error.fields.email?.[0]) setError('email', { message: error.fields.email[0] });
        if (error.fields.password?.[0]) setError('password', { message: error.fields.password[0] });
      }
      setFormError(error instanceof Error ? error : new Error('Could not create the account.'));
    }
  }

  return (
    <AuthLayout
      eyebrow="Join Handshake"
      title="Create your account"
      description="Choose how you want to use the marketplace. You can complete the rest of your profile after signing in."
      asideTitle="Start with a brief or a skill. Not a pitch."
      asideBody="Handshake is built around clear intent. Clients publish the outcome. Freelancers respond with a considered plan. Everyone sees the same status."
      points={[
        'Clients publish structured briefs with a real budget range.',
        'Freelancers build a profile with skills, availability, and rates.',
        'Admins can moderate without ever impersonating either side.',
      ]}
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-600">
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormError error={formError} />

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink-900">
            How will you use Handshake?
          </legend>
          <input type="hidden" {...register('role')} />
          <div className="grid grid-cols-2 gap-2">
            {ROLE_CARDS.map((card) => {
              const selected = role === card.value;
              return (
                <button
                  key={card.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setValue('role', card.value, { shouldValidate: true })}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-500/15'
                      : 'border-paper-200 bg-white hover:border-navy-900/20'
                  }`}
                >
                  <card.icon
                    aria-hidden="true"
                    size={18}
                    className={selected ? 'text-teal-700' : 'text-ink-500'}
                  />
                  <span className="mt-2 block text-sm font-semibold text-navy-900">
                    {card.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-ink-500">
                    {card.description}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.role?.message ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.role.message}</p>
          ) : null}
        </fieldset>

        <Input
          label="Full name"
          autoComplete="name"
          placeholder="Maya Chen"
          error={errors.name?.message}
          {...register('name')}
        />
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
          autoComplete="new-password"
          placeholder="At least 8 characters"
          error={errors.password?.message}
          hint="Include uppercase, lowercase, and a number."
          {...register('password')}
        />
        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" fullWidth loading={isSubmitting}>
          Create account
          <ArrowRight aria-hidden="true" size={15} />
        </Button>
        <p className="text-center text-[11px] leading-5 text-ink-500">
          By creating an account you agree to use Handshake as a demonstration marketplace. Do not enter
          sensitive personal or payment data.
        </p>
      </form>
    </AuthLayout>
  );
}
