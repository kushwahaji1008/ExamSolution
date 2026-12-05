import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Flame, Medal, Trophy } from 'lucide-react';
import { leaderboardApi } from '@/api/leaderboard.api';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/lib/utils';

export function StudentLeaderboardPage() {
  const [period, setPeriod] = useState<'Weekly' | 'Monthly' | 'Overall'>('Weekly');
  const [scope, setScope] = useState<'Global' | 'Course' | 'ExamSeries'>('Global');
  const [scopeId, setScopeId] = useState('');
  const [page, setPage] = useState(1);

  const coursesQuery = useQuery({ queryKey: ['courses', 'all'], queryFn: coursesApi.getAll });
  const seriesQuery = useQuery({ queryKey: ['exam-series', 'all'], queryFn: () => examsApi.searchSeries() });

  const lbQuery = useQuery({
    queryKey: ['leaderboard', period, scope, scope === 'Global' ? 'GLOBAL' : scopeId, page],
    queryFn: () =>
      leaderboardApi.getLeaderboard({
        period,
        scope,
        scopeId: scope === 'Global' ? undefined : scopeId || undefined,
        page,
        pageSize: 20,
      }),
    enabled: scope === 'Global' || Boolean(scopeId),
  });

  const myPointsQuery = useQuery({
    queryKey: ['leaderboard', 'my-points'],
    queryFn: leaderboardApi.getMyPoints,
  });

  const rulesQuery = useQuery({
    queryKey: ['leaderboard', 'rules'],
    queryFn: leaderboardApi.getPointRules,
  });

  const scopeOptions =
    scope === 'Course'
      ? (coursesQuery.data ?? []).map((c) => ({ label: `${c.title} (${c.courseId})`, value: c.courseId }))
      : scope === 'ExamSeries'
        ? (seriesQuery.data ?? []).map((s) => ({ label: `${s.title} (${s.seriesId})`, value: s.seriesId }))
        : [];

  const data = lbQuery.data;
  const myPts = myPointsQuery.data;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Points Leaderboard & Achievements"
        description="Server-calculated rankings based on genuine learning activity, streaks, practice tests, and exam performance."
      />

      {myPts && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardBody className="py-3.5">
              <p className="text-xs text-slate-500">Weekly Points ({myPts.weekKey})</p>
              <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{myPts.weeklyPoints} pts</p>
              <p className="text-[11px] text-slate-400">
                Rank: {myPts.weeklyRank ? `#${myPts.weeklyRank}` : 'Unranked'}
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="py-3">
              <p className="text-xs text-slate-500">Monthly Points</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{myPts.monthlyPoints} pts</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="py-3">
              <p className="text-xs text-slate-500">Overall Points</p>
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{myPts.overallPoints} pts</p>
              <p className="text-[11px] text-slate-400">
                Global Rank: {myPts.overallRank ? `#${myPts.overallRank}` : 'Unranked'}
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="py-3">
              <p className="text-xs text-slate-500">Active Rules</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{(rulesQuery.data ?? []).filter((r) => r.isActive).length}</p>
              <p className="text-[11px] text-slate-400">Daily capped & anti-farm protected</p>
            </CardBody>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader
          title="Standings"
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Tabs
                activeTab={period}
                onChange={(k) => {
                  setPeriod(k as 'Weekly' | 'Monthly' | 'Overall');
                  setPage(1);
                }}
                tabs={[
                  { id: 'Weekly', label: 'Weekly' },
                  { id: 'Monthly', label: 'Monthly' },
                  { id: 'Overall', label: 'Overall' },
                ]}
              />
              <div className="w-full sm:w-44">
                <Select
                  value={scope}
                  onChange={(e) => {
                    const next = e.target.value as 'Global' | 'Course' | 'ExamSeries';
                    setScope(next);
                    setScopeId('');
                    setPage(1);
                  }}
                  options={[
                    { label: 'Global Platform', value: 'Global' },
                    { label: 'By Course', value: 'Course' },
                    { label: 'By Exam Series', value: 'ExamSeries' },
                  ]}
                />
              </div>
              {scope !== 'Global' && (
                <div className="w-full sm:w-52">
                  <Select
                    value={scopeId}
                    onChange={(e) => {
                      setScopeId(e.target.value);
                      setPage(1);
                    }}
                    options={[{ label: `Select ${scope}...`, value: '' }, ...scopeOptions]}
                  />
                </div>
              )}
            </div>
          }
        />
        <CardBody className="space-y-3">
          {lbQuery.isError && <ErrorBanner error={lbQuery.error} />}

          {scope !== 'Global' && !scopeId ? (
            <EmptyState
              icon={<Trophy className="h-6 w-6" />}
              title={`Select a ${scope}`}
              description={`Choose a specific ${scope} above to view its scoped leaderboard rankings.`}
            />
          ) : lbQuery.isLoading ? (
            <Skeleton className="h-48" />
          ) : !data || data.entries.length === 0 ? (
            <EmptyState
              icon={<Medal className="h-6 w-6" />}
              title="No leaderboard entries yet"
              description="Complete lessons, practice tests, or exams to earn points and claim the #1 rank!"
            />
          ) : (
            <>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {data.entries.map((entry) => (
                  <div
                    key={entry.userId}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm ${
                      entry.isCurrentUser ? 'bg-indigo-50/70 dark:bg-indigo-950/40' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          entry.rank === 1
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                            : entry.rank === 2
                              ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100'
                              : entry.rank === 3
                                ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <Avatar name={entry.studentName} src={entry.profilePicture} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {entry.studentName} {entry.isCurrentUser && <Badge variant="primary">You</Badge>}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          <Flame className="mr-0.5 inline h-3 w-3 text-amber-500" />
                          {entry.currentStreak}d streak · <Award className="mr-0.5 inline h-3 w-3 text-emerald-500" />
                          {entry.achievementsCount} badges
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-indigo-600 dark:text-indigo-400">{entry.points} pts</p>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                page={page}
                totalPages={Math.max(1, Math.ceil(data.totalEntries / data.pageSize))}
                totalRecords={data.totalEntries}
                onPageChange={setPage}
              />
            </>
          )}
        </CardBody>
      </Card>

      {myPts && myPts.recentTransactions.length > 0 && (
        <Card>
          <CardHeader title="Points Transaction Ledger" description="Immutable server-side points audit trail" />
          <CardBody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {myPts.recentTransactions.map((tx) => (
              <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{tx.ruleKey}</span>
                  <span className="ml-2 text-slate-400">({tx.referenceType})</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Badge variant="success">+{tx.points} pts</Badge>
                  <span className="text-slate-400">{formatDate(tx.awardedAtUtc, true)}</span>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
