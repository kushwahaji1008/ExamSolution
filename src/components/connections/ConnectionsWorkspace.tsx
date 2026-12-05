import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Link2, Search, Send, ShieldX, UserPlus, X } from 'lucide-react';
import { connectionsApi, type ConnectionSearchCandidate, type TeacherAdminConnection } from '@/api/connections.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError, formatRelativeTime } from '@/lib/utils';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export function ConnectionsWorkspace({ mode }: { mode: 'teacher' | 'admin' }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'incoming' | 'outgoing' | 'active' | 'discover' | 'history'>('incoming');
  const [search, setSearch] = useState('');
  const [noteByTarget, setNoteByTarget] = useState<Record<string, string>>({});

  const myQuery = useQuery({
    queryKey: ['connections', 'my'],
    queryFn: connectionsApi.getMy,
  });

  const searchQuery = useQuery({
    queryKey: ['connections', 'search', mode, search],
    queryFn: () => (mode === 'teacher' ? connectionsApi.searchAdmins(search) : connectionsApi.searchTeachers(search)),
    enabled: tab === 'discover',
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['connections'] });
    queryClient.invalidateQueries({ queryKey: ['monitoring'] });
  };

  const requestMutation = useMutation({
    mutationFn: ({ targetId, note }: { targetId: string; note?: string }) =>
      mode === 'teacher' ? connectionsApi.requestAdmin(targetId, note) : connectionsApi.requestTeacher(targetId, note),
    onSuccess: () => {
      toast.success('Connection request sent', 'The recipient will see it in real time.');
      refresh();
    },
    onError: (err) => toast.error('Request failed', extractApiError(err).message),
  });

  const respondMutation = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => connectionsApi.respond(id, accept),
    onSuccess: (_, vars) => {
      toast.success(vars.accept ? 'Connection accepted' : 'Request declined');
      refresh();
    },
    onError: (err) => toast.error('Action failed', extractApiError(err).message),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => connectionsApi.cancel(id),
    onSuccess: () => {
      toast.info('Request cancelled');
      refresh();
    },
    onError: (err) => toast.error('Cancel failed', extractApiError(err).message),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => connectionsApi.revoke(id, 'Disconnected by participant'),
    onSuccess: () => {
      toast.warning('Connection revoked', 'Admin monitoring access to that teacher was immediately closed.');
      refresh();
    },
    onError: (err) => toast.error('Revoke failed', extractApiError(err).message),
  });

  const data = myQuery.data;
  const targetLabel = mode === 'teacher' ? 'Admin' : 'Teacher';

  const renderConnRow = (c: TeacherAdminConnection, section: 'incoming' | 'outgoing' | 'active') => {
    const counterparty = mode === 'teacher' ? c.admin : c.teacher;
    return (
      <div key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={counterparty?.fullName ?? targetLabel} src={counterparty?.profilePicture} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {counterparty?.fullName ?? (mode === 'teacher' ? c.adminUserId : c.teacherUserId)}
            </p>
            <p className="truncate text-xs text-slate-500">
              {counterparty?.email} · ID: {mode === 'teacher' ? c.adminUserId : c.teacherUserId} · Initiated by {c.initiatedBy}
            </p>
            {c.requestNote && <p className="mt-0.5 text-xs italic text-slate-500">"{c.requestNote}"</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <Badge variant={c.status === 'Accepted' ? 'success' : 'warning'}>{c.status}</Badge>
          {section === 'incoming' && (
            <>
              <Button
                size="xs"
                isLoading={respondMutation.isPending}
                onClick={() => respondMutation.mutate({ id: c.id, accept: true })}
                leftIcon={<Check className="h-3.5 w-3.5" />}
              >
                Accept
              </Button>
              <Button
                size="xs"
                variant="outline"
                isLoading={respondMutation.isPending}
                onClick={() => respondMutation.mutate({ id: c.id, accept: false })}
                leftIcon={<X className="h-3.5 w-3.5" />}
              >
                Reject
              </Button>
            </>
          )}
          {section === 'outgoing' && (
            <Button
              size="xs"
              variant="outline"
              isLoading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(c.id)}
            >
              Cancel
            </Button>
          )}
          {section === 'active' && (
            <Button
              size="xs"
              variant="danger"
              isLoading={revokeMutation.isPending}
              onClick={() => revokeMutation.mutate(c.id)}
              leftIcon={<ShieldX className="h-3.5 w-3.5" />}
            >
              Revoke
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={mode === 'teacher' ? 'Admin Connections' : 'Teacher Connections & Approvals'}
        description={
          mode === 'teacher'
            ? 'Approve or initiate connections with Admins. Only connected Admins can monitor your teaching analytics.'
            : 'Send invitations to Teachers or approve Teacher connection requests. You can only monitor teachers with Accepted connections.'
        }
        actions={
          <Button size="sm" onClick={() => setTab('discover')} leftIcon={<UserPlus className="h-4 w-4" />}>
            Find {targetLabel}s
          </Button>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={(k) => setTab(k as typeof tab)}
        tabs={[
          { id: 'incoming', label: `Incoming (${data?.incomingPending.length ?? 0})` },
          { id: 'outgoing', label: `Sent (${data?.outgoingPending.length ?? 0})` },
          { id: 'active', label: `Active (${data?.activeAccepted.length ?? 0})` },
          { id: 'discover', label: `Find ${targetLabel}s` },
          { id: 'history', label: 'Audit History' },
        ]}
      />

      <Card>
        <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
          {tab === 'discover' ? (
            <div className="space-y-3 py-1">
              <Input
                placeholder={`Search ${targetLabel.toLowerCase()}s by name, email, or User ID...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
              {searchQuery.isLoading ? (
                <Skeleton className="h-32" />
              ) : (searchQuery.data ?? []).length === 0 ? (
                <EmptyState icon={<Link2 className="h-6 w-6" />} title={`No ${targetLabel}s found`} description="Try a different search filter." />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(searchQuery.data ?? []).map((cand: ConnectionSearchCandidate) => (
                    <div key={cand.userId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={cand.fullName} src={cand.profilePicture} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{cand.fullName}</p>
                          <p className="truncate text-xs text-slate-500">
                            {cand.email} · {cand.userId}
                          </p>
                        </div>
                      </div>
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
                        {cand.connectionStatus === 'Accepted' ? (
                          <Badge variant="success">Connected</Badge>
                        ) : cand.connectionStatus === 'Pending' ? (
                          <Badge variant="warning">Pending ({cand.initiatedBy})</Badge>
                        ) : (
                          <>
                            <input
                              type="text"
                              placeholder="Optional note"
                              value={noteByTarget[cand.userId] ?? ''}
                              onChange={(e) => setNoteByTarget((p) => ({ ...p, [cand.userId]: e.target.value }))}
                              className="h-8 min-w-[130px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-base sm:w-40 sm:flex-none sm:text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <Button
                              size="xs"
                              isLoading={requestMutation.isPending}
                              onClick={() => requestMutation.mutate({ targetId: cand.userId, note: noteByTarget[cand.userId] })}
                              leftIcon={<Send className="h-3.5 w-3.5" />}
                            >
                              Send Request
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'history' ? (
            (data?.history ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No connection history yet.</p>
            ) : (
              data!.history.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <span className="font-semibold">{h.fromStatus} {'->'} {h.toStatus}</span>
                    {h.note && <span className="ml-2 text-slate-500">"{h.note}"</span>}
                  </div>
                  <span className="text-slate-400">{formatRelativeTime(h.createdAtUtc)}</span>
                </div>
              ))
            )
          ) : myQuery.isLoading ? (
            <Skeleton className="h-32" />
          ) : (
            (() => {
              const list =
                tab === 'incoming'
                  ? data?.incomingPending ?? []
                  : tab === 'outgoing'
                    ? data?.outgoingPending ?? []
                    : data?.activeAccepted ?? [];
              if (list.length === 0) {
                return (
                  <EmptyState
                    icon={<Link2 className="h-6 w-6" />}
                    title={`No ${tab} connections`}
                    description={`Use Find ${targetLabel}s to initiate a new mutual Teacher-Admin connection.`}
                  />
                );
              }
              return list.map((c) => renderConnRow(c, tab));
            })()
          )}
        </CardBody>
      </Card>
    </div>
  );
}
