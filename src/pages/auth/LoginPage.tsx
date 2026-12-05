import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { extractApiError, getRolePortalHome } from '@/lib/utils';
import { loginSchema, type LoginFormValues } from '@/schemas/auth.schemas';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Checkbox';
import { SeoHead } from '@/components/seo/SeoHead';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, completeAuthSession } = useAuth();
  const toast = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  // MFA Challenge state
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaUserId, setMfaUserId] = useState('');
  const [mfaChallengeToken, setMfaChallengeToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [mfaLoading, setMfaLoading] = useState(false);

  const requestedFrom = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setUnverifiedEmail(null);

    try {
      const response = await login(
        { email: values.email, password: values.password },
        values.rememberMe ?? true,
      );
      if (response.requiresMfa) {
        setMfaRequired(true);
        setMfaUserId(response.user?.userId ?? '');
        setMfaChallengeToken(response.mfaChallengeToken ?? '');
        return;
      }
      toast.success('Welcome back', `Signed in as ${response.user.fullName}`);
      navigate(requestedFrom || getRolePortalHome(response.user.role), { replace: true });
    } catch (err) {
      const parsed = extractApiError(err, 'Invalid email or password.');
      if (parsed.message === 'MFA_REQUIRED') {
        const challengeData = isAxiosError<{ userId?: string; mfaChallengeToken?: string }>(err)
          ? err.response?.data
          : undefined;
        if (challengeData?.userId) setMfaUserId(challengeData.userId);
        if (challengeData?.mfaChallengeToken) setMfaChallengeToken(challengeData.mfaChallengeToken);
        setMfaRequired(true);
        toast.info('Multi-factor authentication required', 'Enter your authenticator or recovery code.');
        return;
      }
      if (parsed.message.toLowerCase().includes('verify your email')) {
        setUnverifiedEmail(values.email);
      }
      setServerError(parsed.message);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaUserId.trim() || !mfaCode.trim()) {
      setServerError('Both User ID and verification code are required.');
      return;
    }
    setMfaLoading(true);
    setServerError(null);
    try {
      const response = useRecovery
        ? await authApi.verifyRecoveryCode(mfaUserId.trim(), mfaCode.trim(), mfaChallengeToken || undefined)
        : await authApi.mfaChallenge(mfaUserId.trim(), mfaCode.trim(), mfaChallengeToken || undefined);
      completeAuthSession(response, getValues('rememberMe') ?? true);
      toast.success('MFA verified', `Signed in as ${response.user.fullName}`);
      navigate(requestedFrom || getRolePortalHome(response.user.role), { replace: true });
    } catch (err) {
      setServerError(extractApiError(err, 'Invalid verification code.').message);
    } finally {
      setMfaLoading(false);
    }
  };

  if (mfaRequired) {
    return (
      <AuthLayout
        title="Two-Factor Verification"
        subtitle="Complete your sign-in using your authenticator or recovery code."
      >
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {serverError}
            </div>
          )}

          <Input
            label="9-Digit User ID"
            placeholder="e.g. 123456789"
            value={mfaUserId}
            onChange={(e) => setMfaUserId(e.target.value)}
            leftIcon={<KeyRound className="h-4 w-4" />}
            hint="Enter your account's 9-digit User ID to complete MFA challenge."
          />

          <Input
            label={useRecovery ? 'Recovery Code' : 'Authenticator Code'}
            placeholder={useRecovery ? 'e.g. A1B2C3D4' : '123456'}
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value)}
            leftIcon={<ShieldCheck className="h-4 w-4" />}
          />

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setUseRecovery((v) => !v)}
              className="cursor-pointer font-semibold text-indigo-600 hover:text-indigo-500"
            >
              {useRecovery ? 'Use authenticator code instead' : 'Use a recovery code'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMfaRequired(false);
                setServerError(null);
              }}
              className="cursor-pointer text-slate-500 hover:text-slate-700"
            >
              Back to login
            </button>
          </div>

          <Button type="submit" className="w-full" isLoading={mfaLoading}>
            Verify &amp; Sign In
          </Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your courses, exam series, and analytics."
    >
      <SeoHead
        title="Sign In | ExamSolution"
        description="Sign in to your ExamSolution student, teacher, or administrator workspace."
        canonicalPath="/login"
      />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <p>{serverError}</p>
            {unverifiedEmail && (
              <Link
                to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                className="mt-1.5 inline-block font-semibold text-indigo-700 underline dark:text-indigo-300"
              >
                Verify email with OTP →
              </Link>
            )}
          </div>
        )}

        <Input
          label="Email Address"
          type="email"
          placeholder="student@university.edu"
          autoComplete="email"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Enter your password"
          autoComplete="current-password"
          leftIcon={<Lock className="h-4 w-4" />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="cursor-pointer rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          <Checkbox label="Remember me" {...register('rememberMe')} />
          <Link
            to="/forgot-password"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          className="mt-2 w-full"
          isLoading={isSubmitting}
          rightIcon={!isSubmitting && <ArrowRight className="h-4 w-4" />}
        >
          Sign In
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        New to ExamSolution?{' '}
        <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">
        Need help or want to request a Course / Exam Series?{' '}
        <Link to="/contact" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          Contact Us
        </Link>
      </p>
    </AuthLayout>
  );
}
