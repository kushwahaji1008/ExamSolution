import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, Save, ShieldCheck } from 'lucide-react';
import { leaderboardApi, type PointRule } from '@/api/leaderboard.api';
import { monitoringApi } from '@/api/monitoring.api';
import { connectionsApi } from '@/api/connections.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError, formatRelativeTime } from '@/lib/utils';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function SuperAdminSettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const rulesQuery = useQuery({ queryKey: ['leaderboard', 'rules'], queryFn: leaderboardApi.getPointRules });
  const [drafts, setDrafts] = useState<Record<string, Partial<PointRule>>>({});

  const saveMutation = useMutation({
    mutationFn: ({ ruleKey, payload }: { ruleKey: string; payload: { points: number; dailyCap: number; cooldownSeconds: number; isActive: boolean } }) =>
      monitoringApi.updatePointRule(ruleKey, payload),
    onSuccess: (updated) => {
      toast.success('Rule updated', `${updated.displayName} now awards ${updated.points} pts.`);
      queryClient.invalidateQueries({ queryKey: ['leaderboard', 'rules'] });
    },
    onError: (err) => toast.error('Update failed', extractApiError(err).message),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Platform Point Rules" description="Configure anti-farm daily caps, cooldowns, and point weights stored in PostgreSQL." />
      <Card>
        <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
          {(rulesQuery.data ?? []).map((rule) => {
            const d = { ...rule, ...(drafts[rule.ruleKey] ?? {}) };
            return (
              <div key={rule.ruleKey} className="grid grid-cols-1 gap-3 py-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
                <div className="min-w-0 sm:col-span-2 lg:col-span-4">
                  <p className="text-sm font-semibold">{rule.displayName}</p>
                  <p className="text-xs text-slate-500">{rule.description}</p>
                </div>
                <div className="lg:col-span-2">
                  <Input
                    label="Points"
                    type="number"
                    value={d.points}
                    onChange={(e) => setDrafts((p) => ({ ...p, [rule.ruleKey]: { ...p[rule.ruleKey], points: Number(e.target.value) } }))}
                  />
                </div>
                <div className="lg:col-span-2">
                  <Input
                    label="Daily Cap (0=∞)"
                    type="number"
                    value={d.dailyCap}
                    onChange={(e) => setDrafts((p) => ({ ...p, [rule.ruleKey]: { ...p[rule.ruleKey], dailyCap: Number(e.target.value) } }))}
                  />
                </div>
                <div className="lg:col-span-2">
                  <Input
                    label="Cooldown (sec)"
                    type="number"
                    value={d.cooldownSeconds}
                    onChange={(e) => setDrafts((p) => ({ ...p, [rule.ruleKey]: { ...p[rule.ruleKey], cooldownSeconds: Number(e.target.value) } }))}
                  />
                </div>
                <div className="lg:col-span-2">
                  <Button
                    size="md"
                    className="w-full"
                    isLoading={saveMutation.isPending}
                    onClick={() =>
                      saveMutation.mutate({
                        ruleKey: rule.ruleKey,
                        payload: {
                          points: Number(d.points),
                          dailyCap: Number(d.dailyCap),
                          cooldownSeconds: Number(d.cooldownSeconds),
                          isActive: Boolean(d.isActive),
                        },
                      })
                    }
                    leftIcon={<Save className="h-3.5 w-3.5" />}
                  >
                    Save
                  </Button>
                </div>
              </div>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}

export function SuperAdminSecurityPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Security Posture & Hardening" description="Active defense layers across authentication, storage, and role isolation." />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { title: 'Argon2id Password Hashing', desc: 'Memory-hard Argon2id (64-bit fixed-time compare) with transparent upgrade from legacy BCrypt on login.' },
          { title: 'Distributed JWT JTI Revocation', desc: 'Logout & token revocation immediately blacklist JWT jti in Redis + PostgreSQL auth_sec.revoked_tokens.' },
          { title: 'Admin-Teacher Connection Isolation', desc: 'PostgreSQL unique ActivePairGuard & server-side IStaffScopeAuthorizationPort enforce 403 on unconnected resources.' },
          { title: 'MFA DataProtection Encryption', desc: 'TOTP secrets encrypted with ASP.NET Data Protection keys (dp:v1:) and rate-limited authentication endpoints.' },
        ].map((item) => (
          <Card key={item.title}>
            <CardHeader title={item.title} action={<Badge variant="success"><ShieldCheck className="h-3 w-3" /> Active</Badge>} />
            <CardBody className="text-xs text-slate-600 dark:text-slate-300">{item.desc}</CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SuperAdminConnectionsAuditPage() {
  const query = useQuery({ queryKey: ['connections', 'all'], queryFn: () => connectionsApi.getAllForSuperAdmin() });
  return (
    <div className="space-y-4">
      <PageHeader title="Platform Teacher-Admin Connections Audit" description="Complete global directory of pending, accepted, and revoked Teacher-Admin relationships." />
      <Card>
        <CardBody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
          {(query.data ?? []).length === 0 ? (
            <div className="flex items-center gap-2 py-6 text-slate-500"><Link2 className="h-4 w-4" /> No Teacher-Admin connection records found.</div>
          ) : (
            query.data!.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <strong>{c.teacher?.fullName ?? c.teacherUserId}</strong> {'<->'} <strong>{c.admin?.fullName ?? c.adminUserId}</strong>{' '}
                  <span className="text-slate-400">(by {c.initiatedBy})</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={c.status === 'Accepted' ? 'success' : c.status === 'Pending' ? 'warning' : 'neutral'}>{c.status}</Badge>
                  <span className="text-slate-400">{formatRelativeTime(c.requestedAtUtc)}</span>
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </div>
  );
}
