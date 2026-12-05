import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { storageApi } from '@/api/storage.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatDate, getRoleLabel } from '@/lib/utils';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordFormValues,
  type UpdateProfileFormValues,
} from '@/schemas/auth.schemas';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'profile' | 'security' | 'mfa' | 'sessions'>('profile');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  // MFA states
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeUrl: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const securityQuery = useQuery({
    queryKey: queryKeys.auth.security,
    queryFn: authApi.getMySecurity,
  });

  const sessionsQuery = useQuery({
    queryKey: queryKeys.auth.sessions,
    queryFn: authApi.getSessions,
    enabled: tab === 'sessions',
  });

  const devicesQuery = useQuery({
    queryKey: queryKeys.auth.devices,
    queryFn: authApi.getDevices,
    enabled: tab === 'sessions',
  });

  const mfaQuery = useQuery({
    queryKey: queryKeys.auth.mfa,
    queryFn: authApi.getMfaInfo,
    enabled: tab === 'mfa',
  });

  const profileForm = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    values: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
      gender: '',
      dateOfBirth: '',
      profilePicture: user?.profilePicture ?? '',
    },
  });

  const passwordForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { oldPassword: '', newPassword: '', confirmPassword: '' },
  });

  const updateProfileMutation = useMutation({
    mutationFn: (vals: UpdateProfileFormValues) =>
      authApi.updateMe({
        fullName: vals.fullName,
        phone: vals.phone || null,
        gender: vals.gender || '',
        dateOfBirth: vals.dateOfBirth ? new Date(vals.dateOfBirth).toISOString() : null,
        profilePicture: vals.profilePicture || null,
      }),
    onSuccess: async () => {
      await refreshUser();
      toast.success('Profile updated');
    },
    onError: (err) => toast.error('Update failed', extractApiError(err).message),
  });

  const changePasswordMutation = useMutation({
    mutationFn: (vals: ChangePasswordFormValues) =>
      authApi.changePassword({ oldPassword: vals.oldPassword, newPassword: vals.newPassword }),
    onSuccess: (res) => {
      toast.success('Password changed', res.message);
      passwordForm.reset();
    },
    onError: (err) => toast.error('Password change failed', extractApiError(err).message),
  });

  const changeEmailMutation = useMutation({
    mutationFn: () => authApi.changeEmail(newEmail, emailPassword),
    onSuccess: async (res) => {
      toast.success('Email change initiated', res.message);
      setNewEmail('');
      setEmailPassword('');
      await refreshUser();
    },
    onError: (err) => toast.error('Email update failed', extractApiError(err).message),
  });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Invalid image', 'Please choose a JPG, PNG, GIF, or WEBP photo.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const res = await storageApi.uploadProfileImage(file);
      profileForm.setValue('profilePicture', res.url, { shouldDirty: false });
      await refreshUser();
      toast.success('Profile photo updated', 'Your new avatar is now live across the platform.');
    } catch (err) {
      toast.error('Upload failed', extractApiError(err).message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await authApi.deleteMe();
      toast.success('Account deleted');
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error('Delete failed', extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Security"
        description={`Manage your account details, password, MFA, and active sessions · ${user ? getRoleLabel(user.role) : ''}`}
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
          { id: 'security', label: 'Password & Email', icon: <Lock className="h-4 w-4" /> },
          { id: 'mfa', label: 'Multi-Factor Auth', icon: <ShieldCheck className="h-4 w-4" /> },
          { id: 'sessions', label: 'Sessions & Devices', icon: <Laptop className="h-4 w-4" /> },
        ]}
      />

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Personal Details" />
            <CardBody>
              <form
                onSubmit={profileForm.handleSubmit((vals) => updateProfileMutation.mutate(vals))}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center gap-4">
                  <Avatar name={user?.fullName ?? 'User'} src={user?.profilePicture} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{user?.fullName}</p>
                    <p className="break-all text-xs text-slate-500">
                      ID: {user?.userId} · {user?.email}
                    </p>
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingAvatar ? 'Uploading...' : 'Upload Avatar'}
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,image/*" onChange={handleAvatarUpload} className="sr-only" />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    error={profileForm.formState.errors.fullName?.message}
                    {...profileForm.register('fullName')}
                  />
                  <Input label="Phone" {...profileForm.register('phone')} />
                  <Input label="Gender" placeholder="e.g. Prefer not to say" {...profileForm.register('gender')} />
                  <Input label="Date of Birth" type="date" {...profileForm.register('dateOfBirth')} />
                </div>
                <Input label="Profile Picture URL" {...profileForm.register('profilePicture')} />

                <Button type="submit" isLoading={updateProfileMutation.isPending}>
                  Save Profile
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card className="h-fit">
            <CardHeader title="Account Status" />
            <CardBody className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Email Verified</span>
                <Badge variant={securityQuery.data?.emailVerified ? 'success' : 'warning'}>
                  {securityQuery.data?.emailVerified ? 'Verified' : 'Pending'}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">MFA Status</span>
                <Badge variant={securityQuery.data?.mfaEnabled ? 'success' : 'neutral'}>
                  {securityQuery.data?.mfaEnabled ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Last Login</span>
                <span>{formatDate(securityQuery.data?.lastLoginAt, true)}</span>
              </div>
              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  onClick={() => setDeleteOpen(true)}
                  leftIcon={<Trash2 className="h-4 w-4" />}
                >
                  Delete My Account
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader title="Change Password" />
            <CardBody>
              <form
                onSubmit={passwordForm.handleSubmit((vals) => changePasswordMutation.mutate(vals))}
                className="space-y-4"
              >
                <Input
                  label="Current Password"
                  type="password"
                  error={passwordForm.formState.errors.oldPassword?.message}
                  {...passwordForm.register('oldPassword')}
                />
                <Input
                  label="New Password"
                  type="password"
                  error={passwordForm.formState.errors.newPassword?.message}
                  {...passwordForm.register('newPassword')}
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  error={passwordForm.formState.errors.confirmPassword?.message}
                  {...passwordForm.register('confirmPassword')}
                />
                <Button type="submit" isLoading={changePasswordMutation.isPending}>
                  Update Password
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Change Email Address" />
            <CardBody className="space-y-4">
              <Input
                label="New Email"
                type="email"
                placeholder="newemail@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                leftIcon={<Mail className="h-4 w-4" />}
              />
              <Input
                label="Current Password"
                type="password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
              />
              <Button
                disabled={!newEmail.trim() || !emailPassword}
                isLoading={changeEmailMutation.isPending}
                onClick={() => changeEmailMutation.mutate()}
              >
                Change Email &amp; Re-verify
              </Button>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'mfa' && (
        <Card>
          <CardHeader
            title="Multi-Factor Authentication (MFA)"
            action={
              <Badge variant={mfaQuery.data?.enabled ? 'success' : 'neutral'}>
                {mfaQuery.data?.enabled ? 'Enabled' : 'Disabled'}
              </Badge>
            }
          />
          <CardBody className="space-y-5">
            {!mfaQuery.data?.enabled ? (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Initialize authenticator setup, then verify using code <code className="font-mono font-semibold">123456</code> (backend development verification).
                </p>
                <Button
                  onClick={async () => {
                    try {
                      const res = await authApi.setupMfa('Authenticator');
                      setMfaSetup({ secret: res.secret, qrCodeUrl: res.qrCodeUrl });
                      toast.info('MFA setup initialized');
                    } catch (err) {
                      toast.error('Setup failed', extractApiError(err).message);
                    }
                  }}
                  leftIcon={<KeyRound className="h-4 w-4" />}
                >
                  Initialize MFA Setup
                </Button>

                {mfaSetup && (
                  <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-xs font-semibold">Secret Key: <code className="font-mono">{mfaSetup.secret}</code></p>
                    <p className="break-all text-xs text-slate-500">URI: {mfaSetup.qrCodeUrl}</p>
                    <div className="flex max-w-sm flex-col gap-2 sm:flex-row">
                      <Input
                        placeholder="Enter 6-digit code"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                      />
                      <Button
                        onClick={async () => {
                          try {
                            const res = await authApi.enableMfa(mfaCode);
                            toast.success('MFA Enabled', res.message);
                            setMfaSetup(null);
                            setMfaCode('');
                            queryClient.invalidateQueries({ queryKey: queryKeys.auth.mfa });
                            queryClient.invalidateQueries({ queryKey: queryKeys.auth.security });
                          } catch (err) {
                            toast.error('Verification failed', extractApiError(err).message);
                          }
                        }}
                      >
                        Enable MFA
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const res = await authApi.getRecoveryCodes();
                      setRecoveryCodes(res.codes);
                    }}
                  >
                    View Recovery Codes
                  </Button>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const res = await authApi.regenerateRecoveryCodes();
                      setRecoveryCodes(res.codes);
                      toast.success('Recovery codes regenerated');
                    }}
                  >
                    Regenerate Codes
                  </Button>
                </div>

                {recoveryCodes.length > 0 && (
                  <div className="grid max-w-md grid-cols-2 gap-2 rounded-xl bg-slate-50 p-4 font-mono text-xs dark:bg-slate-800/70">
                    {recoveryCodes.map((c) => (
                      <div key={c} className="rounded bg-white px-2.5 py-1.5 text-center font-semibold dark:bg-slate-900">
                        {c}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex max-w-sm flex-col gap-2 pt-2 sm:flex-row">
                  <Input
                    placeholder="Verification code to disable MFA"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                  />
                  <Button
                    variant="danger"
                    onClick={async () => {
                      try {
                        const res = await authApi.disableMfa(mfaCode);
                        toast.success('MFA Disabled', res.message);
                        setMfaCode('');
                        setRecoveryCodes([]);
                        queryClient.invalidateQueries({ queryKey: queryKeys.auth.mfa });
                        queryClient.invalidateQueries({ queryKey: queryKeys.auth.security });
                      } catch (err) {
                        toast.error('Failed', extractApiError(err).message);
                      }
                    }}
                  >
                    Disable
                  </Button>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'sessions' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader
              title="Active Sessions"
              action={
                <Button
                  size="xs"
                  variant="danger"
                  onClick={async () => {
                    await authApi.revokeAllSessions();
                    await logout();
                    navigate('/login');
                  }}
                  leftIcon={<LogOut className="h-3.5 w-3.5" />}
                >
                  Revoke All
                </Button>
              }
            />
            <CardBody className="space-y-2.5">
              {(sessionsQuery.data?.sessions ?? []).map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{s.device || 'Web Browser Session'}</p>
                    <p className="text-slate-500">
                      IP: {s.ip || 'Unknown'} · Expires {formatDate(s.expiry)}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={async () => {
                      await authApi.revokeSession(s.id);
                      toast.success('Session revoked');
                      queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions });
                    }}
                  >
                    Revoke
                  </Button>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Connected Devices" />
            <CardBody className="space-y-2.5">
              {(devicesQuery.data?.devices ?? []).map((d) => (
                <div
                  key={d.deviceId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{d.name}</p>
                    <p className="text-slate-500">Active {formatDate(d.lastActive, true)}</p>
                  </div>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={async () => {
                      await authApi.removeDevice(d.deviceId);
                      toast.success('Device removed');
                      queryClient.invalidateQueries({ queryKey: queryKeys.auth.devices });
                      queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions });
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Delete Account"
        confirmLabel="Delete Permanently"
        message="This will deactivate and soft-delete your account. You will be signed out immediately."
      />
    </div>
  );
}
