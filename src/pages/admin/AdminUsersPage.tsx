import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Coins,
  Edit3,
  Lock,
  MailCheck,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import { adminUsersApi } from '@/api/adminUsers.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, getRoleLabel, isSuperAdminRole } from '@/lib/utils';
import {
  createUserAdminSchema,
  updateUserAdminSchema,
  type CreateUserAdminValues,
  type UpdateUserAdminValues,
} from '@/schemas/admin.schemas';
import { UserRole, type AdminUserDetail, type UserDto } from '@/types/auth.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Checkbox } from '@/components/ui/Checkbox';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { EmptyState } from '@/components/ui/EmptyState';

export function AdminUsersPage() {
  const { user } = useAuth();
  const superAdmin = isSuperAdminRole(user?.role);
  const canManageTargetRole = (role: UserRole) =>
    superAdmin || role === UserRole.Student || role === UserRole.Teacher;

  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'users' | 'roles' | 'audit'>('users');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [inspectUser, setInspectUser] = useState<AdminUserDetail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserDto | null>(null);
  const [coinTarget, setCoinTarget] = useState<{ userId: string; fullName: string; email: string } | null>(null);
  const [coinAmount, setCoinAmount] = useState('100');
  const [coinReason, setCoinReason] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const activeWalletUserId = coinTarget?.userId ?? inspectUser?.userId ?? '';
  const targetWalletQuery = useQuery({
    queryKey: ['wallet', 'admin-user', activeWalletUserId],
    queryFn: () => walletApi.adminGetUserWallet(activeWalletUserId, 1, 10),
    enabled: Boolean(activeWalletUserId),
  });

  const grantCoinsMutation = useMutation({
    mutationFn: () => {
      if (!coinTarget) throw new Error('No user selected');
      return walletApi.adminCreditCoins({
        userId: coinTarget.userId,
        amount: Number(coinAmount),
        reason: coinReason.trim() || 'Admin coin grant',
      });
    },
    onSuccess: (res) => {
      toast.success(
        'Coins granted',
        `Credited ${res.creditedAmount} coin(s) to ${res.userId}. New balance: ${formatCoins(res.balance)}.`,
      );
      setCoinAmount('100');
      setCoinReason('');
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      targetWalletQuery.refetch();
      setCoinTarget(null);
    },
    onError: (err) => toast.error('Could not credit coins', extractApiError(err).message),
  });

  const filterParams = {
    page,
    pageSize: 15,
    ...(debouncedSearch.trim() ? { searchQuery: debouncedSearch.trim() } : {}),
    ...(roleFilter !== '' ? { role: Number(roleFilter) as UserRole } : {}),
    ...(activeFilter !== '' ? { isActive: activeFilter === 'true' } : {}),
  };

  const usersQuery = useQuery({
    queryKey: queryKeys.users.list(filterParams),
    queryFn: () => adminUsersApi.getUsers(filterParams),
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminUsersApi.getRoles,
    enabled: tab === 'roles',
    retry: false,
  });

  const permissionsQuery = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: adminUsersApi.getPermissions,
    enabled: tab === 'roles',
    retry: false,
  });

  const auditLogsQuery = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => adminUsersApi.getAuditLogs(1, 20),
    enabled: tab === 'audit',
    retry: false,
  });

  const createForm = useForm<CreateUserAdminValues>({
    resolver: zodResolver(createUserAdminSchema),
    defaultValues: {
      email: '',
      password: '',
      fullName: '',
      role: UserRole.Student,
      isActive: true,
      isEmailVerified: true,
    },
  });

  const editForm = useForm<UpdateUserAdminValues>({
    resolver: zodResolver(updateUserAdminSchema),
  });

  const invalidateUsers = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const createMutation = useMutation({
    mutationFn: adminUsersApi.createUser,
    onSuccess: (res) => {
      toast.success('User created', `User ID: ${res.userId}`);
      createForm.reset();
      setCreateOpen(false);
      invalidateUsers();
    },
    onError: (err) => toast.error('Creation failed', extractApiError(err).message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: UpdateUserAdminValues }) =>
      adminUsersApi.updateUser(userId, payload),
    onSuccess: () => {
      toast.success('User updated');
      setEditingUser(null);
      invalidateUsers();
    },
    onError: (err) => toast.error('Update failed', extractApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) => adminUsersApi.deleteUser(userId),
    onSuccess: () => {
      toast.success('User deleted');
      setDeleteTarget(null);
      invalidateUsers();
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  const createRoleMutation = useMutation({
    mutationFn: () =>
      adminUsersApi.createRole({
        name: newRoleName.trim(),
        description: newRoleDesc.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Role created', `Custom role "${newRoleName.trim()}" added.`);
      setNewRoleName('');
      setNewRoleDesc('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
    onError: (err) => toast.error('Could not create role', extractApiError(err).message),
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (roleId: string) => adminUsersApi.deleteRole(roleId),
    onSuccess: () => {
      toast.success('Role deleted');
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
    onError: (err) => toast.error('Could not delete role', extractApiError(err).message),
  });

  const assignableRoleOptions = superAdmin
    ? [
        { label: 'Student', value: UserRole.Student },
        { label: 'Teacher', value: UserRole.Teacher },
        { label: 'Admin', value: UserRole.Admin },
        { label: 'SuperAdmin', value: UserRole.SuperAdmin },
      ]
    : [
        { label: 'Student', value: UserRole.Student },
        { label: 'Teacher', value: UserRole.Teacher },
      ];

  const openInspector = async (userId: string) => {
    try {
      const detail = await adminUsersApi.getUserById(userId);
      setInspectUser(detail);
    } catch (err) {
      toast.error('Failed to load user details', extractApiError(err).message);
    }
  };

  const runUserAction = async (label: string, fn: () => Promise<{ message: string }>) => {
    try {
      const res = await fn();
      toast.success(label, res.message);
      invalidateUsers();
      if (inspectUser) {
        const refreshed = await adminUsersApi.getUserById(inspectUser.userId);
        setInspectUser(refreshed);
      }
    } catch (err) {
      toast.error(`${label} failed`, extractApiError(err).message);
    }
  };

  const columns: TableColumn<UserDto>[] = [
    {
      key: 'name',
      header: 'User',
      render: (u) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
          <p className="text-xs text-slate-500">
            {u.email} · <span className="font-mono">{u.userId}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <Badge variant="primary">{getRoleLabel(u.role)}</Badge>,
    },
    {
      key: 'verified',
      header: 'Email / MFA',
      render: (u) => (
        <div className="flex gap-1.5">
          <Badge variant={u.isEmailVerified ? 'success' : 'warning'}>
            {u.isEmailVerified ? 'Verified' : 'Unverified'}
          </Badge>
          {u.mfaEnabled && <Badge variant="info">MFA</Badge>}
        </div>
      ),
    },
    {
      key: 'created',
      header: 'Joined',
      render: (u) => <span className="text-xs text-slate-500">{formatDate(u.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (u) => {
        const editable = canManageTargetRole(u.role);
        return (
          <div className="flex justify-end gap-1.5">
            {editable ? (
              <>
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => {
                    setCoinTarget({ userId: u.userId, fullName: u.fullName, email: u.email });
                    setCoinAmount('100');
                    setCoinReason('');
                  }}
                  leftIcon={<Coins className="h-3.5 w-3.5" />}
                >
                  Give Coins
                </Button>
                <Button size="xs" variant="outline" onClick={() => openInspector(u.userId)}>
                  Manage
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setEditingUser(u);
                    editForm.reset({
                      fullName: u.fullName,
                      role: u.role,
                      isActive: true,
                      isEmailVerified: u.isEmailVerified,
                    });
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <Button size="xs" variant="ghost" onClick={() => setDeleteTarget(u)}>
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </>
            ) : (
              <Badge variant="neutral">
                <Lock className="h-3 w-3" />
                SuperAdmin Only
              </Badge>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={superAdmin ? 'SuperAdmin User & System Management' : 'User Management (Students & Teachers)'}
        description={
          superAdmin
            ? 'Full platform governance: create Admins, manage all roles, verify accounts, credit coins, and inspect security audits.'
            : 'Manage Student and Teacher accounts, approve instructors, and grant coins. Admin creation is restricted to SuperAdmin.'
        }
        actions={
          <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
            {superAdmin ? 'Create User / Admin' : 'Create Student / Teacher'}
          </Button>
        }
      />

      <div
        className={
          superAdmin
            ? 'flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200'
            : 'flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
        }
      >
        <ShieldCheck className="h-4 w-4 shrink-0" />
        {superAdmin ? (
          <span>
            <strong>SuperAdmin Mode:</strong> You can manage Students, Teachers, Admins, custom RBAC roles, and every account action across the platform.
          </span>
        ) : (
          <span>
            <strong>Admin Scope:</strong> You can create, approve, update, and credit coins for <strong>Students &amp; Teachers only</strong>. Creating or managing Admin/SuperAdmin users requires SuperAdmin privileges.
          </span>
        )}
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Users', count: usersQuery.data?.totalRecords, icon: <Users className="h-4 w-4" /> },
          { id: 'roles', label: 'Roles & Permissions', icon: <Shield className="h-4 w-4" /> },
          { id: 'audit', label: 'Audit Logs' },
        ]}
      />

      {tab === 'users' && (
        <Card>
          <div className="grid grid-cols-1 gap-3 border-b border-slate-100 p-4 sm:grid-cols-3 dark:border-slate-800">
            <Input
              placeholder="Search name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              placeholder="All Roles"
              options={assignableRoleOptions}
            />
            <Select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Any Active Status"
              options={[
                { label: 'Active Only', value: 'true' },
                { label: 'Inactive Only', value: 'false' },
              ]}
            />
          </div>

          {usersQuery.isError ? (
            <div className="p-4">
              <ErrorBanner error={usersQuery.error} onRetry={() => usersQuery.refetch()} />
            </div>
          ) : usersQuery.isLoading ? (
            <TableSkeleton rows={6} cols={5} />
          ) : (
            <>
              <DataTable
                data={usersQuery.data?.data ?? []}
                columns={columns}
                rowKey={(u) => u.userId}
                renderMobileCard={(u) => {
                  const editable = canManageTargetRole(u.role);
                  return (
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
                          <p className="truncate text-xs text-slate-500">
                            {u.email} · <span className="font-mono">{u.userId}</span>
                          </p>
                        </div>
                        <Badge variant="primary" className="shrink-0">{getRoleLabel(u.role)}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={u.isEmailVerified ? 'success' : 'warning'}>
                            {u.isEmailVerified ? 'Verified' : 'Unverified'}
                          </Badge>
                          {u.mfaEnabled && <Badge variant="info">MFA</Badge>}
                        </div>
                        <span className="text-slate-400">{formatDate(u.createdAt)}</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                        {editable ? (
                          <>
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => {
                                setCoinTarget({ userId: u.userId, fullName: u.fullName, email: u.email });
                                setCoinAmount('100');
                                setCoinReason('');
                              }}
                              leftIcon={<Coins className="h-3.5 w-3.5" />}
                            >
                              Coins
                            </Button>
                            <Button size="xs" variant="outline" onClick={() => openInspector(u.userId)}>
                              Manage
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              aria-label={`Edit ${u.fullName}`}
                              onClick={() => {
                                setEditingUser(u);
                                editForm.reset({
                                  fullName: u.fullName,
                                  role: u.role,
                                  isActive: true,
                                  isEmailVerified: u.isEmailVerified,
                                });
                              }}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              aria-label={`Delete ${u.fullName}`}
                              onClick={() => setDeleteTarget(u)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          </>
                        ) : (
                          <Badge variant="neutral">
                            <Lock className="h-3 w-3" />
                            SuperAdmin Only
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                }}
                emptyState={
                  <div className="p-6">
                    <EmptyState
                      icon={<Users className="h-6 w-6" />}
                      title="No users match your filters"
                      description="Try clearing search filters or create a new user."
                    />
                  </div>
                }
              />
              <Pagination
                page={usersQuery.data?.page ?? 1}
                totalPages={usersQuery.data?.totalPages ?? 1}
                totalRecords={usersQuery.data?.totalRecords}
                onPageChange={setPage}
              />
            </>
          )}
        </Card>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader
              title="Dynamic Roles (/api/v1/roles)"
              description={superAdmin ? 'SuperAdmin can create & delete custom RBAC roles' : 'Read-only view — SuperAdmin required to modify roles'}
            />
            <CardBody className="space-y-4">
              {superAdmin && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <Input
                    label="New Custom Role Name"
                    placeholder="e.g. ContentModerator"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                  />
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      placeholder="Short role description..."
                      value={newRoleDesc}
                      onChange={(e) => setNewRoleDesc(e.target.value)}
                    />
                    <Button
                      size="sm"
                      className="shrink-0"
                      disabled={!newRoleName.trim()}
                      isLoading={createRoleMutation.isPending}
                      onClick={() => createRoleMutation.mutate()}
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                    >
                      Add Role
                    </Button>
                  </div>
                </div>
              )}

              {rolesQuery.isError ? (
                <ErrorBanner
                  error={rolesQuery.error}
                  title="Roles Service Unavailable"
                  onRetry={() => rolesQuery.refetch()}
                />
              ) : (
                <div className="space-y-2">
                  {(rolesQuery.data ?? []).map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{r.name}</p>
                        <p className="break-words text-xs text-slate-500">{r.description}</p>
                      </div>
                      {superAdmin && (
                        <Button
                          size="xs"
                          variant="ghost"
                          isLoading={deleteRoleMutation.isPending}
                          onClick={() => deleteRoleMutation.mutate(r.id)}
                          aria-label={`Delete role ${r.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Permissions (/api/v1/permissions)" />
            <CardBody>
              {permissionsQuery.isError ? (
                <ErrorBanner
                  error={permissionsQuery.error}
                  title="Permissions Service Unavailable"
                  onRetry={() => permissionsQuery.refetch()}
                />
              ) : (
                <div className="space-y-2">
                  {(permissionsQuery.data ?? []).map((p) => (
                    <div key={p.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <Card>
          <CardHeader title="System Audit Logs (/api/v1/audit-security/audit-logs)" />
          <CardBody>
            {auditLogsQuery.isError ? (
              <ErrorBanner
                error={auditLogsQuery.error}
                title="Audit Security Service Unavailable"
                onRetry={() => auditLogsQuery.refetch()}
              />
            ) : (
              <div className="space-y-2">
                {(auditLogsQuery.data?.data ?? []).map((log) => (
                  <div key={log.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <span className="font-semibold">{log.actionType}</span> · {log.details}
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Create User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={superAdmin ? 'Create User (Student / Teacher / Admin)' : 'Create Student or Teacher'}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-create-user" isLoading={createMutation.isPending}>
              Create User
            </Button>
          </>
        }
      >
        <form
          id="admin-create-user"
          onSubmit={createForm.handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
        >
          <Input label="Full Name" error={createForm.formState.errors.fullName?.message} {...createForm.register('fullName')} />
          <Input label="Email" type="email" error={createForm.formState.errors.email?.message} {...createForm.register('email')} />
          <Input label="Password" type="password" error={createForm.formState.errors.password?.message} {...createForm.register('password')} />
          <Select
            label="Role"
            options={assignableRoleOptions}
            {...createForm.register('role', { valueAsNumber: true })}
          />
          <div className="flex flex-wrap gap-4">
            <Checkbox label="Active" {...createForm.register('isActive')} />
            <Checkbox label="Email Verified" {...createForm.register('isEmailVerified')} />
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Edit User ${editingUser?.userId ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-edit-user" isLoading={updateMutation.isPending}>
              Save
            </Button>
          </>
        }
      >
        <form
          id="admin-edit-user"
          onSubmit={editForm.handleSubmit((vals) =>
            editingUser && updateMutation.mutate({ userId: editingUser.userId, payload: vals }),
          )}
          className="space-y-4"
        >
          <Input label="Full Name" {...editForm.register('fullName')} />
          <Select
            label="Role"
            options={assignableRoleOptions}
            {...editForm.register('role', { valueAsNumber: true })}
          />
          <div className="flex flex-wrap gap-4">
            <Checkbox label="Active" {...editForm.register('isActive')} />
            <Checkbox label="Email Verified" {...editForm.register('isEmailVerified')} />
          </div>
        </form>
      </Modal>

      {/* User Security & Lifecycle Inspector Modal */}
      <Modal
        open={Boolean(inspectUser)}
        onClose={() => setInspectUser(null)}
        title={`Manage User · ${inspectUser?.fullName ?? ''}`}
        size="lg"
      >
        {inspectUser && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3 dark:bg-slate-800/60">
              <div>
                <span className="text-slate-500">User ID</span>
                <p className="font-mono font-bold">{inspectUser.userId}</p>
              </div>
              <div>
                <span className="text-slate-500">Approval</span>
                <p className="font-semibold">{inspectUser.isApproved ? 'Approved' : 'Pending Approval'}</p>
              </div>
              <div>
                <span className="text-slate-500">Status</span>
                <p className="font-semibold">
                  {inspectUser.isActive ? 'Active' : 'Inactive'} · {inspectUser.isLocked ? 'Locked' : 'Unlocked'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {!inspectUser.isApproved && (
                <Button
                  size="sm"
                  variant="success"
                  onClick={() => runUserAction('Approve User', () => adminUsersApi.approveUser(inspectUser.userId))}
                  leftIcon={<UserCheck className="h-4 w-4" />}
                >
                  Approve Teacher
                </Button>
              )}
              {!inspectUser.isEmailVerified && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => runUserAction('Verify Email', () => adminUsersApi.verifyUserEmail(inspectUser.userId))}
                  leftIcon={<MailCheck className="h-4 w-4" />}
                >
                  Verify Email
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  runUserAction(
                    inspectUser.isActive ? 'Deactivate User' : 'Activate User',
                    () =>
                      inspectUser.isActive
                        ? adminUsersApi.deactivateUser(inspectUser.userId)
                        : adminUsersApi.activateUser(inspectUser.userId),
                  )
                }
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                {inspectUser.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  runUserAction(
                    inspectUser.isLocked ? 'Unlock User' : 'Lock User',
                    () =>
                      inspectUser.isLocked
                        ? adminUsersApi.unlockUser(inspectUser.userId)
                        : adminUsersApi.lockUser(inspectUser.userId),
                  )
                }
                leftIcon={inspectUser.isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              >
                {inspectUser.isLocked ? 'Unlock' : 'Lock Account'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => runUserAction('Reset MFA', () => adminUsersApi.resetUserMfa(inspectUser.userId))}
              >
                Reset MFA
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  runUserAction('Revoke Sessions', () => adminUsersApi.revokeUserSessions(inspectUser.userId))
                }
              >
                Revoke Sessions
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setCoinTarget({
                    userId: inspectUser.userId,
                    fullName: inspectUser.fullName,
                    email: inspectUser.email,
                  });
                  setCoinAmount('100');
                  setCoinReason('');
                }}
                leftIcon={<Coins className="h-4 w-4" />}
              >
                Give Coins ({targetWalletQuery.data ? formatCoins(targetWalletQuery.data.balance) : 'Wallet'})
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() =>
                  runUserAction('Force Password Reset', () =>
                    adminUsersApi.forcePasswordReset(inspectUser.userId),
                  )
                }
              >
                Force Password Reset
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Give Coins Modal */}
      <Modal
        open={Boolean(coinTarget)}
        onClose={() => setCoinTarget(null)}
        title={`Give Coins to ${coinTarget?.fullName ?? ''}`}
        description={coinTarget ? `${coinTarget.email} · User ID: ${coinTarget.userId}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCoinTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={!coinTarget || !(Number(coinAmount) >= 1) || grantCoinsMutation.isPending}
              isLoading={grantCoinsMutation.isPending}
              onClick={() => grantCoinsMutation.mutate()}
              leftIcon={<Coins className="h-4 w-4" />}
            >
              Credit Coins
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs dark:border-amber-800/50 dark:bg-amber-950/30">
            <span className="font-medium text-amber-900 dark:text-amber-200">Current Wallet Balance</span>
            <span className="font-bold text-amber-900 dark:text-amber-100">
              {targetWalletQuery.isLoading
                ? 'Loading...'
                : formatCoins(targetWalletQuery.data?.balance ?? 0)}
            </span>
          </div>

          <Input
            label="Coins to Credit*"
            type="number"
            min={1}
            max={1000000}
            step="1"
            value={coinAmount}
            onChange={(e) => setCoinAmount(e.target.value)}
          />

          <Input
            label="Reason / Note"
            placeholder="e.g. Scholarship bonus, event reward, manual adjustment"
            value={coinReason}
            onChange={(e) => setCoinReason(e.target.value)}
          />

          {targetWalletQuery.data && targetWalletQuery.data.transactions.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Recent Wallet Activity
              </p>
              <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                {targetWalletQuery.data.transactions.slice(0, 5).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span className="truncate">{tx.description}</span>
                    <span className={tx.type === 'CREDIT' ? 'font-bold text-emerald-600' : 'font-bold text-rose-600'}>
                      {tx.type === 'CREDIT' ? '+' : '-'}{tx.amount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.userId)}
        title="Delete User"
        confirmLabel="Delete User"
        isLoading={deleteMutation.isPending}
        message={`Soft-delete user ${deleteTarget?.fullName ?? ''} (${deleteTarget?.email ?? ''}) and terminate active sessions?`}
      />
    </div>
  );
}
