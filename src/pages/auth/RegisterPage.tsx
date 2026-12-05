import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Gift, Lock, Mail, Phone, User, XCircle } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { extractApiError } from '@/lib/utils';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth.schemas';
import { UserRole } from '@/types/auth.types';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SeoHead } from '@/components/seo/SeoHead';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRef = searchParams.get('ref')?.trim().toUpperCase() ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      role: UserRole.Student,
      referralCode: initialRef,
      password: '',
      confirmPassword: '',
    },
  });

  const selectedRole = watch('role');
  const emailValue = watch('email');
  const debouncedEmail = useDebounce(emailValue, 450);

  useEffect(() => {
    const trimmed = debouncedEmail?.trim() ?? '';
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailStatus('idle');
      return;
    }
    let active = true;
    setEmailStatus('checking');
    authApi
      .checkEmailAvailability(trimmed)
      .then((res) => {
        if (active) setEmailStatus(res.available ? 'available' : 'taken');
      })
      .catch(() => {
        if (active) setEmailStatus('idle');
      });
    return () => {
      active = false;
    };
  }, [debouncedEmail]);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const res = await authApi.register({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone || undefined,
        role: values.role,
        referralCode: values.referralCode?.trim() ? values.referralCode.trim().toUpperCase() : undefined,
        password: values.password,
      });
      toast.success('Registration initiated', res.message);
      navigate(`/verify-email?email=${encodeURIComponent(values.email)}`, {
        state: { role: values.role, message: res.message },
      });
    } catch (err) {
      setServerError(extractApiError(err, 'Registration failed.').message);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join as a student or instructor to start learning and assessing."
    >
      <SeoHead
        title="Register | ExamSolution"
        description="Create a free ExamSolution account to enroll in courses, attempt exam series, and track merit ranks."
        canonicalPath="/register"
      />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {serverError}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Account Role
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              { role: UserRole.Student as const, label: 'Student', desc: 'Instant access after OTP' },
              { role: UserRole.Teacher as const, label: 'Teacher', desc: 'Requires Admin approval' },
            ].map((item) => {
              const active = selectedRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => setValue('role', item.role, { shouldValidate: true })}
                  className={
                    active
                      ? 'cursor-pointer rounded-xl border-2 border-indigo-600 bg-indigo-50/70 p-3 text-left dark:border-indigo-500 dark:bg-indigo-950/40'
                      : 'cursor-pointer rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50'
                  }
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
                </button>
              );
            })}
          </div>
          {errors.role && <p className="mt-1 text-xs text-rose-600">{errors.role.message}</p>}
        </div>

        <Input
          label="Full Name"
          placeholder="Alex Rivera"
          leftIcon={<User className="h-4 w-4" />}
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Input
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="h-4 w-4" />}
          rightElement={
            emailStatus === 'available' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : emailStatus === 'taken' ? (
              <XCircle className="h-4 w-4 text-rose-500" />
            ) : null
          }
          error={
            errors.email?.message ||
            (emailStatus === 'taken' ? 'An account with this email already exists' : undefined)
          }
          {...register('email')}
        />

        <Input
          label="Phone (Optional)"
          type="tel"
          placeholder="+1 555 234 5678"
          leftIcon={<Phone className="h-4 w-4" />}
          error={errors.phone?.message}
          {...register('phone')}
        />

        <Input
          label="Referral Code (Optional)"
          placeholder="e.g. EXM4K8P2"
          leftIcon={<Gift className="h-4 w-4 text-amber-500" />}
          hint="Verify your email after signup to earn 100 bonus coins for both you and your referrer."
          error={errors.referralCode?.message}
          {...register('referralCode')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Minimum 6 characters"
          leftIcon={<Lock className="h-4 w-4" />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="cursor-pointer rounded-md p-1 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          error={errors.password?.message}
          {...register('password')}
        />

        <Input
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Re-enter password"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button
          type="submit"
          className="w-full"
          isLoading={isSubmitting}
          disabled={emailStatus === 'taken'}
          rightIcon={!isSubmitting && <ArrowRight className="h-4 w-4" />}
        >
          Create Account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
          Sign in
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">
        Have questions?{' '}
        <Link to="/contact" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          Contact Us / Request Course
        </Link>
      </p>
    </AuthLayout>
  );
}
