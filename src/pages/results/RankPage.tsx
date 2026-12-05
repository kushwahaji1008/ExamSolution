import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Crown,
  Medal,
  Search,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { resultsApi } from '@/api/results.api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/layouts/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SeoHead } from '@/components/seo/SeoHead';

export function RankPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryExamId = searchParams.get('examId') ?? '';

  const [examSearch, setExamSearch] = useState('');
  const [selectedExamId, setSelectedExamId] = useState(queryExamId);

  const overviewQuery = useQuery({
    queryKey: ['results', 'my-ranks', user?.userId],
    queryFn: resultsApi.getMyRanks,
    enabled: Boolean(user?.userId),
  });

  const myRanks = overviewQuery.data?.myRanks ?? [];
  const releasedExams = overviewQuery.data?.releasedExams ?? [];
  const awaitingReleaseCount = overviewQuery.data?.awaitingReleaseCount ?? 0;

  useEffect(() => {
    if (queryExamId) {
      setSelectedExamId(queryExamId);
      return;
    }
    if (!selectedExamId) {
      const firstId = myRanks[0]?.examId ?? releasedExams[0]?.examId ?? '';
      if (firstId) setSelectedExamId(firstId);
    }
  }, [queryExamId, selectedExamId, myRanks, releasedExams]);

  const leaderboardQuery = useQuery({
    queryKey: ['results', 'leaderboard', selectedExamId, 15],
    queryFn: () => resultsApi.getExamLeaderboard(selectedExamId, 15),
    enabled: Boolean(selectedExamId),
  });

  const filteredReleased = useMemo(() => {
    const list = releasedExams;
    if (!examSearch.trim()) return list;
    const q = examSearch.trim().toLowerCase();
    return list.filter(
      (item) =>
        item.examTitle.toLowerCase().includes(q) ||
        item.examId.toLowerCase().includes(q),
    );
  }, [releasedExams, examSearch]);

  const stats = useMemo(() => {
    if (myRanks.length === 0) {
      return {
        releasedCount: 0,
        bestRank: '—',
        avgPercentile: '—',
        bestScorePct: '—',
      };
    }
    const bestRank = Math.min(...myRanks.map((r) => r.rank));
    const avgPercentile = Math.round(
      myRanks.reduce((sum, r) => sum + r.percentile, 0) / myRanks.length,
    );
    const bestScorePct = Math.round(Math.max(...myRanks.map((r) => r.percentage)));
    return {
      releasedCount: myRanks.length,
      bestRank: `#${bestRank}`,
      avgPercentile: `${avgPercentile}%`,
      bestScorePct: `${bestScorePct}%`,
    };
  }, [myRanks]);

  const selectExam = (examId: string) => {
    setSelectedExamId(examId);
    setSearchParams({ examId }, { replace: true });
  };

  const leaderboardData = leaderboardQuery.data;
  const top3 = (leaderboardData?.leaderboard ?? []).slice(0, 3);
  const myRankBanner = leaderboardData?.myRank;

  return (
    <div className="space-y-6">
      <SeoHead
        title="Exam Ranks & Top 15 Leaderboard | ExamSolution"
        description="Inspect your official released exam ranks, percentiles, and the Top 15 merit leaderboard across assessments."
        noIndex
      />

      <PageHeader
        title="Exam Ranks & Top 15 Leaderboard"
        description="Check your official rank after result release for every exam and explore the Top 15 merit list."
        actions={
          <Link to="/results">
            <Button variant="outline" leftIcon={<Award className="h-4 w-4" />}>
              View Detailed Results
            </Button>
          </Link>
        }
      />

      {awaitingReleaseCount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
          <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            You have <strong>{awaitingReleaseCount}</strong> exam attempt(s) awaiting result release. Your rank and Top 15 merit position unlock once the instructor publishes results.
          </span>
        </div>
      )}

      {overviewQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Released Exams Ranked"
            value={stats.releasedCount}
            subtitle={`${releasedExams.length} total released exam(s)`}
            icon={<Trophy className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Best Rank Achieved"
            value={stats.bestRank}
            subtitle="Highest merit rank across exams"
            icon={<Crown className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Average Percentile"
            value={stats.avgPercentile}
            subtitle="Computed across published results"
            icon={<Medal className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Best Score %"
            value={stats.bestScorePct}
            subtitle="Peak released exam percentage"
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="sky"
          />
        </div>
      )}

      {overviewQuery.isError && (
        <ErrorBanner error={overviewQuery.error} onRetry={() => overviewQuery.refetch()} />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Student's Released Exam Ranks & Exam Switcher */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader
              title="Released Exams & Your Rank"
              description="Ranks appear after result release"
            />
            <CardBody className="space-y-4">
              <Input
                placeholder="Search exam title or ID..."
                value={examSearch}
                onChange={(e) => setExamSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />

              {overviewQuery.isLoading ? (
                <TableSkeleton rows={5} cols={2} />
              ) : filteredReleased.length === 0 ? (
                <EmptyState
                  icon={<Trophy className="h-6 w-6" />}
                  title="No released exam ranks yet"
                  description="Once results are finalized and published for an exam, rankings and the Top 15 leaderboard will appear here."
                />
              ) : (
                <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredReleased.map((item) => {
                    const active = item.examId === selectedExamId;
                    return (
                      <button
                        key={item.examId}
                        type="button"
                        onClick={() => selectExam(item.examId)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-500 dark:bg-indigo-950/40'
                            : 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                            <ThumbnailImage
                              src={item.examThumbnailUrl}
                              alt={item.examTitle}
                              kind="exam"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                {item.examId}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Users className="h-3 w-3" />
                                {item.participantCount}
                              </span>
                            </div>
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {item.examTitle}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Top: {item.topScore} / {item.maxScore}
                              {item.latestPublishedAt ? ` · Released ${formatDate(item.latestPublishedAt)}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {item.myRank ? (
                            <>
                              <Badge variant="primary">Rank #{item.myRank}</Badge>
                              <p className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                {item.myScore} pts ({Math.round(item.myPercentage ?? 0)}%)
                              </p>
                            </>
                          ) : (
                            <Badge variant="neutral">Top 15</Badge>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Right: Top 15 Leaderboard */}
        <div className="space-y-4 lg:col-span-7">
          {!selectedExamId ? (
            <Card>
              <CardBody className="py-12">
                <EmptyState
                  icon={<Medal className="h-7 w-7" />}
                  title="Select an exam to view Top 15"
                  description="Choose any released exam from the list on the left to inspect its official Top 15 merit list."
                />
              </CardBody>
            </Card>
          ) : leaderboardQuery.isLoading ? (
            <Card>
              <CardBody>
                <TableSkeleton rows={8} cols={4} />
              </CardBody>
            </Card>
          ) : leaderboardQuery.isError ? (
            <ErrorBanner error={leaderboardQuery.error} onRetry={() => leaderboardQuery.refetch()} />
          ) : (
            <Card>
              <CardHeader
                title={`Top 15 Leaderboard · ${leaderboardData?.examTitle ?? selectedExamId}`}
                description={`${leaderboardData?.totalParticipants ?? 0} total ranked participant(s) with published results`}
                action={
                  myRankBanner?.resultId && (
                    <Link to={`/results/${myRankBanner.resultId}`}>
                      <Button size="xs" variant="outline">
                        My Scorecard
                      </Button>
                    </Link>
                  )
                }
              />
              <CardBody className="space-y-5">
                {myRankBanner && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 dark:border-indigo-800/50 dark:bg-indigo-950/40">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Your Official Standing
                      </p>
                      <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                        Rank #{myRankBanner.rank} out of {myRankBanner.totalStudents} · Percentile {myRankBanner.percentile.toFixed(1)}%
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {myRankBanner.totalScore} / {myRankBanner.maxScore}
                      </p>
                      <Badge variant={myRankBanner.isPassed ? 'success' : 'danger'}>
                        {myRankBanner.percentage.toFixed(1)}% · {myRankBanner.isPassed ? 'Passed' : 'Needs Improvement'}
                      </Badge>
                    </div>
                  </div>
                )}

                {top3.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {top3.map((entry, idx) => {
                      const medalStyles =
                        idx === 0
                          ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700/60 dark:bg-amber-950/30'
                          : idx === 1
                            ? 'border-slate-300 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-800/50'
                            : 'border-orange-300 bg-orange-50/60 dark:border-orange-800/50 dark:bg-orange-950/20';
                      const isSelf = entry.userId === user?.userId;
                      return (
                        <div
                          key={entry.resultId}
                          className={`rounded-xl border p-3.5 ${medalStyles}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                              <Trophy className="h-3.5 w-3.5 text-amber-500" />
                              Rank #{entry.rank}
                            </span>
                            {isSelf && <Badge variant="primary">You</Badge>}
                          </div>
                          <div className="mt-2.5 flex items-center gap-2.5">
                            <Avatar
                              name={entry.studentName}
                              src={entry.profilePicture}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                {entry.studentName}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {entry.userId}
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {entry.totalScore} / {entry.maxScore}
                            </span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {entry.percentage.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(leaderboardData?.leaderboard?.length ?? 0) === 0 ? (
                  <EmptyState
                    icon={<Trophy className="h-6 w-6" />}
                    title="No published rankings yet"
                    description="No released results exist for this exam yet."
                  />
                ) : (
                  <>
                    {/* Mobile Leaderboard Cards */}
                    <div className="space-y-2 md:hidden">
                      {leaderboardData!.leaderboard.map((row) => {
                        const isSelf = row.userId === user?.userId;
                        return (
                          <div
                            key={row.resultId}
                            className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                              isSelf
                                ? 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-700 dark:bg-indigo-950/30'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="w-7 shrink-0 font-mono text-sm font-bold text-slate-700 dark:text-slate-200">
                                #{row.rank}
                              </span>
                              <Avatar name={row.studentName} src={row.profilePicture} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                    {row.studentName}
                                  </span>
                                  {isSelf && <Badge variant="primary">You</Badge>}
                                </div>
                                <p className="font-mono text-[11px] text-slate-500">ID: {row.userId}</p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                {row.totalScore}/{row.maxScore}
                              </p>
                              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                {row.percentage.toFixed(1)}%
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop/Tablet Table */}
                    <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block dark:border-slate-800">
                      <table className="w-full min-w-[540px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                          <tr>
                            <th className="px-4 py-3">Rank</th>
                            <th className="px-4 py-3">Student</th>
                            <th className="px-4 py-3 text-right">Score</th>
                            <th className="px-4 py-3 text-right">Accuracy</th>
                            <th className="px-4 py-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {leaderboardData!.leaderboard.map((row) => {
                            const isSelf = row.userId === user?.userId;
                            return (
                              <tr
                                key={row.resultId}
                                className={
                                  isSelf
                                    ? 'bg-indigo-50/70 font-medium dark:bg-indigo-950/30'
                                    : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                                }
                              >
                                <td className="px-4 py-3 font-bold">
                                  #{row.rank}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <Avatar
                                      name={row.studentName}
                                      src={row.profilePicture}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className="truncate font-semibold text-slate-900 dark:text-white">
                                          {row.studentName}
                                        </span>
                                        {isSelf && <Badge variant="primary">You</Badge>}
                                      </div>
                                      <p className="font-mono text-[11px] text-slate-500">
                                        ID: {row.userId}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right font-semibold">
                                  {row.totalScore} / {row.maxScore}
                                </td>
                                <td className="px-4 py-3 text-right font-semibold text-indigo-600 dark:text-indigo-400">
                                  {row.percentage.toFixed(1)}%
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <Badge variant={row.isPassed ? 'success' : 'neutral'}>
                                    {row.isPassed ? 'Passed' : 'Evaluated'}
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
