import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, Mail, RefreshCw } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { extractApiError } from '@/lib/utils';
import { verifyEmailSchema, type VerifyEmailFormValues } from '@/schemas/auth.schemas';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { completeAuthSession } = useAuth();
  const toast = useToast();

  const initialEmail = searchParams.get('email') ?? '';
  const registrationInfo = (location.state as { message?: string } | null)?.message;
  const [serverError, setServerError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const {
    register,
    getValues,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { email: initialEmail, otp: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const onSubmit = async (values: VerifyEmailFormValues) => {
    setServerError(null);
    try {
      const response = await authApi.verifyEmail(values);
      if (response.token) {
        completeAuthSession(response, true);
        toast.success('Email verified', 'Your account is now verified and active.');
        navigate('/dashboard', { replace: true });
      } else {
        toast.success('Email verified', 'You can now sign in.');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setServerError(extractApiError(err, 'Invalid or expired verification code.').message);
    }
  };

  const handleResend = async () => {
    const email = getValues('email').trim();
    if (!email) {
      setServerError('Enter your email address before resending OTP.');
      return;
    }
    setResending(true);
    setServerError(null);
    try {
      const res = await authApi.resendOtp(email);
      toast.success('OTP Sent', res.message);
      setCooldown(30);
    } catch (err) {
      setServerError(extractApiError(err, 'Could not resend OTP.').message);
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Enter the 6-digit verification code sent to your inbox."
    >
      <div className="space-y-4">
        {registrationInfo && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
            {registrationInfo}
          </div>
        )}

        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="6-Digit OTP Code"
            placeholder="123456"
            leftIcon={<KeyRound className="h-4 w-4" />}
            error={errors.otp?.message}
            {...register('otp')}
          />

          <Button
            type="submit"
            className="w-full"
            isLoading={isSubmitting}
            leftIcon={!isSubmitting && <CheckCircle2 className="h-4 w-4" />}
          >
            Verify Email
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResend}
            isLoading={resending}
            disabled={cooldown > 0}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
          </Button>

          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Back to Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
