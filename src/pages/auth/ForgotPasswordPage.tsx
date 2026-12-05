import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError } from '@/lib/utils';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordFormValues,
  type ResetPasswordFormValues,
} from '@/schemas/auth.schemas';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [targetEmail, setTargetEmail] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const requestForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: '', otp: '', newPassword: '', confirmPassword: '' },
  });

  const handleRequestOtp = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      const res = await authApi.forgotPassword(values.email);
      setTargetEmail(values.email);
      resetForm.setValue('email', values.email);
      setStep('reset');
      toast.success('Reset OTP sent', res.message);
    } catch (err) {
      setServerError(extractApiError(err, 'Failed to initiate password reset.').message);
    }
  };

  const handleResetPassword = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      const res = await authApi.resetPassword({
        email: values.email,
        otp: values.otp,
        newPassword: values.newPassword,
      });
      toast.success('Password reset', res.message);
      navigate('/login');
    } catch (err) {
      setServerError(extractApiError(err, 'Failed to reset password.').message);
    }
  };

  return (
    <AuthLayout
      title={step === 'request' ? 'Reset your password' : 'Set a new password'}
      subtitle={
        step === 'request'
          ? 'We will send a 6-digit reset OTP to your registered email.'
          : `Enter the OTP sent to ${targetEmail || 'your email'} and choose a new password.`
      }
    >
      {serverError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {serverError}
        </div>
      )}

      {step === 'request' ? (
        <form onSubmit={requestForm.handleSubmit(handleRequestOtp)} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={requestForm.formState.errors.email?.message}
            {...requestForm.register('email')}
          />

          <Button
            type="submit"
            className="w-full"
            isLoading={requestForm.formState.isSubmitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Send Reset OTP
          </Button>
        </form>
      ) : (
        <form onSubmit={resetForm.handleSubmit(handleResetPassword)} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            leftIcon={<Mail className="h-4 w-4" />}
            error={resetForm.formState.errors.email?.message}
            {...resetForm.register('email')}
          />
          <Input
            label="OTP Code"
            placeholder="123456"
            leftIcon={<KeyRound className="h-4 w-4" />}
            error={resetForm.formState.errors.otp?.message}
            {...resetForm.register('otp')}
          />
          <Input
            label="New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Minimum 6 characters"
            leftIcon={<Lock className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="cursor-pointer rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            error={resetForm.formState.errors.newPassword?.message}
            {...resetForm.register('newPassword')}
          />
          <Input
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter password"
            leftIcon={<Lock className="h-4 w-4" />}
            error={resetForm.formState.errors.confirmPassword?.message}
            {...resetForm.register('confirmPassword')}
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep('request')}>
              Back
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={resetForm.formState.isSubmitting}
            >
              Reset Password
            </Button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
          Back to Sign In
        </Link>
      </p>
    </AuthLayout>
  );
}
