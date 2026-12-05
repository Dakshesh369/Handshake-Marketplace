import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  KeyRound,
  LockKeyhole,
  MapPin,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { aiApi, authApi, publicApi, usersApi } from '../lib/endpoints';
import { ApiError } from '../lib/api';
import { AVAILABILITY_OPTIONS } from '../lib/content';
import { AVAILABILITY_LABELS, centsToDollarInput, formatMoney, ROLE_LABELS } from '../lib/format';
import {
  changePasswordFormSchema,
  profileFormSchema,
  type ChangePasswordFormValues,
  type ProfileFormValues,
} from '../lib/validation';
import type { SelfProfile } from '../lib/types';
import {
  Avatar,
  Badge,
  Button,
  buttonClasses,
  Card,
  FormError,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { PasswordInput } from '../components/PasswordInput';
import { SkillPicker } from '../components/SkillPicker';

function profileToForm(profile: SelfProfile): ProfileFormValues {
  return {
    name: profile.name,
    headline: profile.headline ?? '',
    location: profile.location ?? '',
    bio: profile.bio ?? '',
    avatarUrl: profile.avatarUrl ?? '',
    title: profile.freelancerProfile?.title ?? '',
    hourlyRate: centsToDollarInput(profile.freelancerProfile?.hourlyRateCents),
    availability: profile.freelancerProfile?.availability ?? 'AVAILABLE',
    experienceYears:
      profile.freelancerProfile?.experienceYears != null
        ? String(profile.freelancerProfile.experienceYears)
        : '',
    portfolioUrl: profile.freelancerProfile?.portfolioUrl ?? '',
    skillIds: profile.freelancerProfile?.skills.map((skill) => skill.id) ?? [],
    companyName: profile.clientProfile?.companyName ?? '',
    industry: profile.clientProfile?.industry ?? '',
    website: profile.clientProfile?.website ?? '',
  };
}

export function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const profileResource = useAsyncData(async () => (await usersApi.profile()).profile, 'self-profile');
  const skillsResource = useAsyncData(async () => (await publicApi.skills()).skills, 'skills');
  const profile = profileResource.data;
  const skills = skillsResource.data ?? [];
  const [formError, setFormError] = useState<ApiError | Error | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [draftMode, setDraftMode] = useState<'provider' | 'local' | null>(null);
  const [passwordError, setPasswordError] = useState<ApiError | Error | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      headline: '',
      location: '',
      bio: '',
      avatarUrl: '',
      title: '',
      hourlyRate: '',
      availability: 'AVAILABLE',
      experienceYears: '',
      portfolioUrl: '',
      skillIds: [],
      companyName: '',
      industry: '',
      website: '',
    },
  });

  const bio = watch('bio');
  const headline = watch('headline');
  const skillIds = watch('skillIds');
  const availability = watch('availability');

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    setError: setPasswordFieldError,
    formState: { errors: passwordErrors, isSubmitting: changingPassword },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (profile) reset(profileToForm(profile));
  }, [profile, reset]);

  useEffect(() => {
    if (!profile) return;
    const raw = window.sessionStorage.getItem('handshake:profile-draft');
    if (!raw) return;
    window.sessionStorage.removeItem('handshake:profile-draft');
    try {
      const stored = JSON.parse(raw) as { headline?: string; bio?: string };
      if (stored.headline) setValue('headline', stored.headline, { shouldValidate: true });
      if (stored.bio) setValue('bio', stored.bio, { shouldValidate: true });
      toast({
        title: 'Assistant draft added',
        description: 'Review your headline and bio before saving.',
        tone: 'info',
      });
    } catch {
      // Ignore malformed stored drafts.
    }
  }, [profile, setValue, toast]);

  const role = profile?.role ?? user?.role ?? 'CLIENT';

  async function generateProfileDraft() {
    setDrafting(true);
    setFormError(null);
    try {
      // The server already reads the stored profile. Passing the current bio back
      // as "highlights" made the local fallback append it a second time.
      const response = await aiApi.profileDraft();
      setValue('headline', response.draft.headline, { shouldValidate: true });
      setValue('bio', response.draft.bio, { shouldValidate: true });
      setDraftMode(response.mode);
      toast({
        title: 'Draft added to your profile',
        description: 'Edit anything you like. Nothing is saved until you choose Save profile.',
        tone: 'success',
      });
    } catch (error) {
      setFormError(error instanceof Error ? error : new Error('Could not generate a profile draft.'));
    } finally {
      setDrafting(false);
    }
  }

  async function saveProfile(values: ProfileFormValues) {
    setFormError(null);
    const common = {
      name: values.name,
      headline: values.headline,
      location: values.location,
      bio: values.bio,
      avatarUrl: values.avatarUrl,
    };

    const roleFields =
      role === 'FREELANCER'
        ? {
            title: values.title,
            hourlyRateCents:
              values.hourlyRate.trim() === ''
                ? null
                : Math.round(Number(values.hourlyRate) * 100),
            availability: values.availability,
            experienceYears:
              values.experienceYears.trim() === '' ? null : Number(values.experienceYears),
            portfolioUrl: values.portfolioUrl,
            skillIds: values.skillIds,
          }
        : role === 'CLIENT'
          ? {
              companyName: values.companyName,
              industry: values.industry,
              website: values.website,
            }
          : {};

    try {
      const response = await usersApi.updateProfile({ ...common, ...roleFields });
      updateUser(response.profile);
      reset(profileToForm(response.profile));
      setDraftMode(null);
      toast({
        title: 'Profile saved',
        description: 'Your public profile now shows the latest details.',
        tone: 'success',
      });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        const fields = error.fields;
        if (fields.name?.[0]) setError('name', { message: fields.name[0] });
        if (fields.headline?.[0]) setError('headline', { message: fields.headline[0] });
        if (fields.bio?.[0]) setError('bio', { message: fields.bio[0] });
        if (fields.location?.[0]) setError('location', { message: fields.location[0] });
        if (fields.avatarUrl?.[0]) setError('avatarUrl', { message: fields.avatarUrl[0] });
        if (fields.title?.[0]) setError('title', { message: fields.title[0] });
        if (fields.hourlyRateCents?.[0]) setError('hourlyRate', { message: fields.hourlyRateCents[0] });
        if (fields.availability?.[0]) setError('availability', { message: fields.availability[0] });
        if (fields.experienceYears?.[0]) {
          setError('experienceYears', { message: fields.experienceYears[0] });
        }
        if (fields.portfolioUrl?.[0]) setError('portfolioUrl', { message: fields.portfolioUrl[0] });
        if (fields.skillIds?.[0]) setError('skillIds', { message: fields.skillIds[0] });
        if (fields.companyName?.[0]) setError('companyName', { message: fields.companyName[0] });
        if (fields.industry?.[0]) setError('industry', { message: fields.industry[0] });
        if (fields.website?.[0]) setError('website', { message: fields.website[0] });
      }
      setFormError(error instanceof Error ? error : new Error('Could not save your profile.'));
    }
  }

  async function changePassword(values: ChangePasswordFormValues) {
    setPasswordError(null);
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      resetPassword();
      toast({
        title: 'Password changed',
        description: 'Other sessions were signed out for safety.',
        tone: 'success',
      });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        if (error.fields.currentPassword?.[0]) {
          setPasswordFieldError('currentPassword', { message: error.fields.currentPassword[0] });
        }
        if (error.fields.newPassword?.[0]) {
          setPasswordFieldError('newPassword', { message: error.fields.newPassword[0] });
        }
      }
      setPasswordError(error instanceof Error ? error : new Error('Could not change your password.'));
    }
  }

  if (profileResource.loading) {
    return (
      <div className="container-handshake">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-9 w-1/2 max-w-sm" />
        <Skeleton className="mt-3 h-4 w-96" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
          <Card className="p-6">
            <Skeleton className="h-16 w-16 rounded-full" />
            <Skeleton className="mt-5 h-11 w-full" />
            <Skeleton className="mt-4 h-11 w-full" />
            <Skeleton className="mt-4 h-28 w-full" />
          </Card>
          <Card className="p-6">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-3/4" />
          </Card>
        </div>
      </div>
    );
  }

  if (profileResource.error || !profile) {
    return (
      <div className="container-handshake py-10">
        <Card className="border-rose-100 bg-rose-50/40 p-6">
          <p className="font-display text-lg font-semibold text-navy-900">
            We could not load your profile
          </p>
          <p className="mt-1 text-sm text-ink-600">
            {profileResource.error?.message ?? 'Please refresh and try again.'}
          </p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={profileResource.reload}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const publicProfilePath =
    role === 'FREELANCER'
      ? `/freelancers/${profile.id}`
      : role === 'CLIENT'
        ? `/clients/${profile.id}`
        : null;

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Your profile is what clients and freelancers see before they decide to work with you. Keep it accurate, specific, and current."
        actions={
          <>
            <Badge tone="muted">{ROLE_LABELS[role]}</Badge>
            {publicProfilePath ? (
              <Link
                to={publicProfilePath}
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
              >
                View public profile
                <ArrowUpRight aria-hidden="true" size={13} />
              </Link>
            ) : null}
          </>
        }
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Card className="p-6 sm:p-7">
          <form onSubmit={handleSubmit(saveProfile)} noValidate className="space-y-6">
            <FormError error={formError} />

            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-paper-50 p-4">
              <Avatar name={profile.name} src={profile.avatarUrl} size={64} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold text-navy-900">
                  {profile.name}
                  {role !== 'ADMIN' ? (
                    <BadgeCheck
                      aria-hidden="true"
                      size={17}
                      className="ml-1.5 inline text-teal-600"
                    />
                  ) : null}
                </p>
                <p className="truncate text-xs text-ink-500">{profile.email}</p>
                <p className="mt-0.5 text-[11px] text-ink-500">
                  Member since {new Date(profile.createdAt).getFullYear()}
                </p>
              </div>
            </div>

            <section>
              <h2 className="font-display text-lg font-semibold text-navy-900">
                Public identity
              </h2>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Your name, headline, location, and bio appear on your public profile.
              </p>
              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    required
                    autoComplete="name"
                    error={errors.name?.message}
                    {...register('name')}
                  />
                  <Input
                    label="Location"
                    placeholder="Lisbon, Portugal"
                    error={errors.location?.message}
                    {...register('location')}
                  />
                </div>
                <Input
                  label="Headline"
                  placeholder={
                    role === 'FREELANCER'
                      ? 'Product designer for calm, useful software'
                      : 'Founder building tools for independent hotels'
                  }
                  error={errors.headline?.message}
                  hint="One clear sentence, not a list of buzzwords."
                  {...register('headline')}
                />
                <Textarea
                  label="Bio"
                  rows={7}
                  placeholder="What you do, who you do it for, and how you work."
                  error={errors.bio?.message}
                  hint={`${bio.length.toLocaleString()}/3,000 characters`}
                  {...register('bio')}
                />
                <Input
                  label="Avatar image URL"
                  type="url"
                  placeholder="https://example.com/avatar.jpg"
                  error={errors.avatarUrl?.message}
                  hint="Optional. Leave blank to use your initials."
                  {...register('avatarUrl')}
                />
              </div>
            </section>

            {role === 'FREELANCER' ? (
              <section className="border-t border-paper-100 pt-6">
                <h2 className="font-display text-lg font-semibold text-navy-900">
                  Freelancer details
                </h2>
                <p className="mt-1 text-xs leading-5 text-ink-500">
                  These details appear on proposals and your public profile.
                </p>
                <div className="mt-4 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Professional title"
                      placeholder="Senior front-end engineer"
                      error={errors.title?.message}
                      {...register('title')}
                    />
                    <Input
                      label="Hourly rate"
                      inputMode="decimal"
                      prefix="$"
                      suffix="/hr"
                      placeholder="85"
                      error={errors.hourlyRate?.message}
                      hint="Optional. Leave blank to discuss rates directly."
                      {...register('hourlyRate')}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Availability"
                      options={AVAILABILITY_OPTIONS}
                      error={errors.availability?.message}
                      {...register('availability')}
                    />
                    <Input
                      label="Years of experience"
                      inputMode="numeric"
                      placeholder="8"
                      error={errors.experienceYears?.message}
                      {...register('experienceYears')}
                    />
                  </div>
                  <Input
                    label="Portfolio URL"
                    type="url"
                    placeholder="https://yourportfolio.com"
                    error={errors.portfolioUrl?.message}
                    {...register('portfolioUrl')}
                  />
                  <SkillPicker
                    skills={skills}
                    value={skillIds}
                    onChange={(next) => setValue('skillIds', next, { shouldValidate: true })}
                    max={20}
                    label="Skills"
                    hint="Choose up to 20. These power discovery and recommendations."
                    error={errors.skillIds?.message}
                  />
                </div>
              </section>
            ) : null}

            {role === 'CLIENT' ? (
              <section className="border-t border-paper-100 pt-6">
                <h2 className="font-display text-lg font-semibold text-navy-900">
                  Client details
                </h2>
                <p className="mt-1 text-xs leading-5 text-ink-500">
                  Give freelancers context about the organization behind the brief.
                </p>
                <div className="mt-4 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Company name"
                      placeholder="Northwind Studio"
                      error={errors.companyName?.message}
                      {...register('companyName')}
                    />
                    <Input
                      label="Industry"
                      placeholder="Hospitality"
                      error={errors.industry?.message}
                      {...register('industry')}
                    />
                  </div>
                  <Input
                    label="Website"
                    type="url"
                    placeholder="https://northwind.example"
                    error={errors.website?.message}
                    {...register('website')}
                  />
                </div>
              </section>
            ) : null}

            <div className="flex flex-col-reverse gap-2 border-t border-paper-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-[11px] text-ink-500">
                <LockKeyhole aria-hidden="true" size={12} />
                Your email and account role cannot be changed here.
              </p>
              <Button type="submit" loading={isSubmitting}>
                <Save aria-hidden="true" size={15} />
                Save profile
              </Button>
            </div>
          </form>
        </Card>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="overflow-hidden">
            <div className="h-16 bg-[radial-gradient(20rem_10rem_at_50%_0%,rgba(20,158,130,0.2),transparent_70%)]" />
            <div className="-mt-8 px-5 pb-5">
              <Avatar
                name={profile.name}
                src={profile.avatarUrl}
                size={64}
                className="ring-4 ring-white"
              />
              <p className="mt-2 font-display text-lg font-semibold text-navy-900">
                {profile.name}
              </p>
              <p className="text-xs font-medium text-ink-600">
                {headline || (role === 'FREELANCER' ? 'Add a headline' : 'Client on Handshake')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500">
                {profile.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin aria-hidden="true" size={11} />
                    {profile.location}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1">
                  <UserRound aria-hidden="true" size={11} />
                  {ROLE_LABELS[role]}
                </span>
              </div>
              {role === 'FREELANCER' ? (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-teal-50 px-3 py-2 text-[11px] font-medium text-teal-800">
                  <span>{AVAILABILITY_LABELS[availability]}</span>
                  {profile.freelancerProfile?.hourlyRateCents != null ? (
                    <span className="tabular">
                      {formatMoney(profile.freelancerProfile.hourlyRateCents)}/hr
                    </span>
                  ) : null}
                </div>
              ) : null}
              {publicProfilePath ? (
                <Link
                  to={publicProfilePath}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-600"
                >
                  Preview public profile
                  <ArrowUpRight aria-hidden="true" size={12} />
                </Link>
              ) : null}
            </div>
          </Card>

          {role === 'FREELANCER' ? (
            <Card className="border-teal-100 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Sparkles aria-hidden="true" size={16} className="text-teal-700" />
                Draft your profile
              </p>
              <p className="mt-2 text-xs leading-5 text-ink-600">
                The assistant uses your title, current bio, and skills to suggest a clearer headline
                and summary. You review and edit before saving.
              </p>
              <Button
                variant="secondary"
                fullWidth
                className="mt-3"
                loading={drafting}
                onClick={generateProfileDraft}
              >
                <Wand2 aria-hidden="true" size={15} />
                Draft headline and bio
              </Button>
              {draftMode ? (
                <p className="mt-2 text-[11px] leading-4 text-teal-800">
                  {draftMode === 'local'
                    ? 'Generated locally from your stored profile.'
                    : 'Generated by the configured AI provider.'}{' '}
                  Nothing is saved automatically.
                </p>
              ) : null}
            </Card>
          ) : null}

          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <ShieldCheck aria-hidden="true" size={16} className="text-teal-700" />
              Privacy note
            </p>
            <p className="mt-2 text-xs leading-5 text-ink-600">
              Your email is private. Only your name, public profile fields, and marketplace activity
              are shown to other members. You can clear optional fields at any time.
            </p>
          </Card>
        </aside>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900/[0.06] text-navy-800">
              <KeyRound aria-hidden="true" size={18} />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-navy-900">Change password</h2>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Choose a strong password you do not use anywhere else.
              </p>
            </div>
          </div>
          <form onSubmit={handlePasswordSubmit(changePassword)} noValidate className="mt-5 space-y-4">
            <FormError error={passwordError} />
            <PasswordInput
              label="Current password"
              autoComplete="current-password"
              error={passwordErrors.currentPassword?.message}
              {...registerPassword('currentPassword')}
            />
            <PasswordInput
              label="New password"
              autoComplete="new-password"
              hint="At least 8 characters with uppercase, lowercase, and a number."
              error={passwordErrors.newPassword?.message}
              {...registerPassword('newPassword')}
            />
            <PasswordInput
              label="Confirm new password"
              autoComplete="new-password"
              error={passwordErrors.confirmPassword?.message}
              {...registerPassword('confirmPassword')}
            />
            <Button type="submit" variant="secondary" loading={changingPassword}>
              Update password
            </Button>
          </form>
        </Card>

        <Card className="p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <BriefcaseBusiness aria-hidden="true" size={18} />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-navy-900">Account</h2>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Your role determines which marketplace actions are available.
              </p>
            </div>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-paper-100 pb-3">
              <dt className="text-ink-500">Email</dt>
              <dd className="truncate font-medium text-ink-800">{profile.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-paper-100 pb-3">
              <dt className="text-ink-500">Role</dt>
              <dd>
                <Badge tone="navy">{ROLE_LABELS[role]}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-500">Member since</dt>
              <dd className="font-medium text-ink-800">
                {new Date(profile.createdAt).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </dd>
            </div>
          </dl>
          <p className="mt-4 rounded-xl bg-paper-50 px-3 py-2.5 text-[11px] leading-5 text-ink-500">
            Need a role change or account deletion? This demo does not expose those actions. Contact
            the administrator account if you are evaluating Handshake.
          </p>
        </Card>
      </div>
    </div>
  );
}
