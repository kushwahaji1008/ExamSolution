import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Copy,
  ExternalLink,
  Gift,
  Layers,
  Share2,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { walletApi } from '@/api/wallet.api';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate } from '@/lib/utils';
import { EnrollmentStatus } from '@/types/course.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Pagination } from '@/components/ui/Pagination';
import { Tabs } from '@/components/ui/Tabs';

export function WalletPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [txnPage, setTxnPage] = useState(1);
  const [txnTypeFilter, setTxnTypeFilter] = useState<'ALL' | 'CREDIT' | 'DEBIT'>('ALL');
  const [purchaseTab, setPurchaseTab] = useState<'courses' | 'exams' | 'series'>('courses');
  const [applyCodeInput, setApplyCodeInput] = useState('');
  const [copiedMode, setCopiedMode] = useState<'code' | 'link' | null>(null);

  const pageSize = 10;

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
  });

  const referralQuery = useQuery({
    queryKey: queryKeys.wallet.referral,
    queryFn: walletApi.getReferralSummary,
  });

  const transactionsQuery = useQuery({
    queryKey: queryKeys.wallet.transactions(txnPage, txnTypeFilter),
    queryFn: () => walletApi.getTransactions(txnPage, pageSize, txnTypeFilter),
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.courses.myEnrollments,
    queryFn: enrollmentApi.getMyCourses,
  });

  const myExamsQuery = useQuery({
    queryKey: queryKeys.exams.myPurchases,
    queryFn: enrollmentApi.getMyExams,
  });

  const mySeriesQuery = useQuery({
    queryKey: queryKeys.exams.mySeries,
    queryFn: enrollmentApi.getMySeries,
  });

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.all,
    queryFn: coursesApi.getAll,
  });

  const examsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
  });

  const seriesQuery = useQuery({
    queryKey: queryKeys.exams.series,
    queryFn: examsApi.getAllSeries,
  });

  const applyReferralMutation = useMutation({
    mutationFn: (code: string) => walletApi.applyReferralCode(code),
    onSuccess: (res) => {
      toast.success('Referral bonus unlocked!', res.message);
      setApplyCodeInput('');
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
    onError: (err) => toast.error('Could not apply referral code', extractApiError(err).message),
  });

  const courseMap = new Map((coursesQuery.data ?? []).map((c) => [c.courseId, c]));
  const examMap = new Map((examsQuery.data ?? []).map((e) => [e.examId, e]));
  const seriesMap = new Map((seriesQuery.data ?? []).map((s) => [s.seriesId, s]));

  const courseEnrollments = enrollmentsQuery.data ?? [];
  const examEnrollments = myExamsQuery.data ?? [];
  const seriesEnrollments = mySeriesQuery.data ?? [];

  const referral = referralQuery.data;
  const referralCode = referral?.referralCode ?? '';
  const inviteLink =
    referralCode && typeof window !== 'undefined'
      ? `${window.location.origin}/register?ref=${encodeURIComponent(referralCode)}`
      : '';

  const copyToClipboard = async (text: string, mode: 'code' | 'link') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      toast.success(
        mode === 'code' ? 'Referral code copied' : 'Invite link copied',
        mode === 'code' ? referralCode : 'Share this link with friends to earn 100 coins each.',
      );
      window.setTimeout(() => setCopiedMode((prev) => (prev === mode ? null : prev)), 2500);
    } catch {
      toast.error('Clipboard unavailable', `Copy manually: ${text}`);
    }
  };

  const transactions = transactionsQuery.data?.transactions ?? [];
  const totalTxns = transactionsQuery.data?.totalRecords ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalTxns / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet, Referrals & Purchases"
        description="Earn 100 coins for both you and your friend on every verified referral, and spend coins on courses or exams."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/exams">
              <Button variant="outline" leftIcon={<ClipboardCheck className="h-4 w-4" />}>
                Browse Exams
              </Button>
            </Link>
            <Link to="/courses">
              <Button leftIcon={<BookOpen className="h-4 w-4" />}>Browse Courses</Button>
            </Link>
          </div>
        }
      />

      {(walletQuery.isError || referralQuery.isError) && (
        <ErrorBanner
          error={walletQuery.error ?? referralQuery.error}
          onRetry={() => {
            walletQuery.refetch();
            referralQuery.refetch();
          }}
        />
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Available Wallet Balance"
          value={
            walletQuery.isLoading
              ? '...'
              : `${(walletQuery.data?.balance ?? 0).toLocaleString()} Coins`
          }
          subtitle="Use coins anytime for courses, exams, or exam series"
          icon={<Coins className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label="Referral Coins Earned"
          value={
            referralQuery.isLoading
              ? '...'
              : `${(referral?.totalCoinsEarned ?? 0).toLocaleString()} Coins`
          }
          subtitle={`${referral?.totalReferrals ?? 0} friend referral(s) · 100 coins each`}
          icon={<Gift className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Unlocked Purchases"
          value={courseEnrollments.length + examEnrollments.length + seriesEnrollments.length}
          subtitle={`${courseEnrollments.length} courses · ${examEnrollments.length} exams · ${seriesEnrollments.length} series`}
          icon={<Wallet className="h-5 w-5" />}
          accent="emerald"
        />
      </div>

      {/* Refer & Earn Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Refer Friends & Earn 100 Coins Each"
            description="Invite a friend using your code or link. Once they verify their email (or apply your code), BOTH of you receive 100 wallet coins immediately."
            action={
              <Badge variant="primary" className="shrink-0">
                <Sparkles className="h-3 w-3" />
                100 Coins Each
              </Badge>
            }
          />
          <CardBody className="space-y-5">
            {referralQuery.isLoading ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              <>
                <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-indigo-50/70 p-4 dark:border-amber-900/50 dark:from-amber-950/30 dark:via-slate-900 dark:to-indigo-950/30">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Your Personal Referral Code
                      </p>
                      <p className="mt-1 break-all font-mono text-xl font-extrabold tracking-widest text-slate-900 sm:text-2xl dark:text-white">
                        {referralCode || 'Generating...'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!referralCode}
                        onClick={() => copyToClipboard(referralCode, 'code')}
                        leftIcon={
                          copiedMode === 'code' ? (
                            <Check className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )
                        }
                      >
                        {copiedMode === 'code' ? 'Copied Code' : 'Copy Code'}
                      </Button>
                      <Button
                        size="sm"
                        disabled={!inviteLink}
                        onClick={() => copyToClipboard(inviteLink, 'link')}
                        leftIcon={
                          copiedMode === 'link' ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Share2 className="h-4 w-4" />
                          )
                        }
                      >
                        {copiedMode === 'link' ? 'Copied Link' : 'Copy Invite Link'}
                      </Button>
                    </div>
                  </div>
                  {inviteLink && (
                    <p className="mt-3 truncate rounded-lg bg-white/80 px-3 py-1.5 font-mono text-xs text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                      {inviteLink}
                    </p>
                  )}
                </div>

                {/* Apply a friend's code OR show redeemed badge */}
                {referral?.canApplyReferralCode ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (applyCodeInput.trim()) {
                        applyReferralMutation.mutate(applyCodeInput.trim());
                      }
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                      Have a Friend&apos;s Referral Code?
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Enter their code once to claim 100 bonus coins for yourself and reward them 100 coins too.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <Input
                        placeholder="Enter referral code (e.g. EXM4K8P2)"
                        value={applyCodeInput}
                        onChange={(e) => setApplyCodeInput(e.target.value.toUpperCase())}
                        leftIcon={<Gift className="h-4 w-4 text-amber-500" />}
                      />
                      <Button
                        type="submit"
                        disabled={!applyCodeInput.trim() || applyReferralMutation.isPending}
                        isLoading={applyReferralMutation.isPending}
                        className="shrink-0"
                      >
                        Claim 100 Coins
                      </Button>
                    </div>
                  </form>
                ) : referral?.referredByCode ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/30">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Joined with referral code{' '}
                        <strong className="font-mono">{referral.referredByCode}</strong> —{' '}
                        <strong>+{referral.welcomeBonusEarned} Coins</strong> welcome bonus credited.
                      </span>
                    </div>
                    <Badge variant="success">Rewarded</Badge>
                  </div>
                ) : null}
              </>
            )}
          </CardBody>
        </Card>

        {/* Referred Friends List */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Referred Friends"
            description={`${referral?.totalReferrals ?? 0} verified signup(s)`}
            action={<Users className="h-4 w-4 text-slate-400" />}
          />
          <CardBody>
            {referralQuery.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : !referral || referral.referrals.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No referrals yet"
                description="Share your referral link above. Each verified signup gives you and your friend 100 coins."
              />
            ) : (
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {referral.referrals.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {entry.referredUserName}
                      </p>
                      <p className="text-xs text-slate-500">
                        ID {entry.referredUserId} · {formatDate(entry.rewardedAt, true)}
                      </p>
                    </div>
                    <Badge variant="success" className="shrink-0">
                      +{entry.coinsEarned} Coins
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Wallet Transaction Ledger */}
      <Card>
        <CardHeader
          title="Coin Transaction Passbook"
          description="Live record of referral credits and course / exam / series coin purchases"
          action={
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'CREDIT', 'DEBIT'] as const).map((t) => (
                <Button
                  key={t}
                  size="xs"
                  variant={txnTypeFilter === t ? 'primary' : 'outline'}
                  onClick={() => {
                    setTxnTypeFilter(t);
                    setTxnPage(1);
                  }}
                >
                  {t === 'ALL' ? 'All' : t === 'CREDIT' ? 'Credits (+)' : 'Purchases (-)'}
                </Button>
              ))}
            </div>
          }
        />
        <CardBody className="p-0">
          {transactionsQuery.isLoading ? (
            <div className="p-5">
              <Skeleton className="h-40 w-full" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Coins className="h-6 w-6" />}
                title="No transactions recorded yet"
                description="Refer a friend for 100 coins or unlock a course/exam to see your wallet passbook here."
              />
            </div>
          ) : (
            <>
              {/* Mobile Transaction Passbook Cards */}
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {transactions.map((txn) => {
                  const isCredit = txn.type.toUpperCase() === 'CREDIT';
                  return (
                    <div key={txn.id} className="space-y-1.5 p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={isCredit ? 'success' : 'danger'}>
                          {isCredit ? (
                            <ArrowDownLeft className="h-3 w-3" />
                          ) : (
                            <ArrowUpRight className="h-3 w-3" />
                          )}
                          {isCredit ? 'Credit' : 'Spent'}
                        </Badge>
                        <span
                          className={`text-sm font-bold ${
                            isCredit
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {txn.amount.toLocaleString()} Coins
                        </span>
                      </div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {txn.description || txn.sourceService}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono">{txn.referenceId || '—'}</span>
                        <span>{formatDate(txn.timestamp, true)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Description</th>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {transactions.map((txn) => {
                      const isCredit = txn.type.toUpperCase() === 'CREDIT';
                      return (
                        <tr key={txn.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-3">
                            <Badge variant={isCredit ? 'success' : 'danger'}>
                              {isCredit ? (
                                <ArrowDownLeft className="h-3 w-3" />
                              ) : (
                                <ArrowUpRight className="h-3 w-3" />
                              )}
                              {isCredit ? 'Credit' : 'Spent'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                            {txn.description || txn.sourceService}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {txn.referenceId || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {formatDate(txn.timestamp, true)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-bold ${
                              isCredit
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isCredit ? '+' : '-'}
                            {txn.amount.toLocaleString()} Coins
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={txnPage}
                totalPages={totalPages}
                totalRecords={totalTxns}
                onPageChange={setTxnPage}
              />
            </>
          )}
        </CardBody>
      </Card>

      {/* Purchased Courses / Exams / Series */}
      <Card>
        <CardHeader
          title="My Purchased Courses, Exams & Series"
          description="Items unlocked with your wallet coins"
          action={
            <Tabs
              activeTab={purchaseTab}
              onChange={setPurchaseTab}
              tabs={[
                { id: 'courses', label: 'Courses', count: courseEnrollments.length },
                { id: 'exams', label: 'Exams', count: examEnrollments.length },
                { id: 'series', label: 'Exam Series', count: seriesEnrollments.length },
              ]}
            />
          }
        />
        <CardBody>
          {purchaseTab === 'courses' ? (
            enrollmentsQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : courseEnrollments.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-6 w-6" />}
                title="No active course enrollments"
                description="Use your wallet coins to enroll in courses from the catalog."
                action={
                  <Link to="/courses">
                    <Button>Browse Courses</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {courseEnrollments.map((enr) => {
                  const course = courseMap.get(enr.courseId);
                  return (
                    <div
                      key={enr.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {course?.title ?? enr.courseId}
                          </p>
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            {EnrollmentStatus[enr.status] ?? 'Active'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {enr.enrollmentId} · Enrolled {formatDate(enr.enrolledAt, true)} · Paid{' '}
                          {formatCoins(enr.coinsPaid)}
                        </p>
                      </div>
                      <Link to={`/courses/${enr.courseId}`}>
                        <Button
                          size="sm"
                          variant="outline"
                          rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        >
                          Open Course
                        </Button>
                      </Link>
                    </div>
                  );
                })}
              </div>
            )
          ) : purchaseTab === 'exams' ? (
            myExamsQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : examEnrollments.length === 0 ? (
              <EmptyState
                icon={<ClipboardCheck className="h-6 w-6" />}
                title="No purchased paid exams yet"
                description="Purchase paid exams with your wallet coins from the Exams catalog."
                action={
                  <Link to="/exams">
                    <Button>Browse Exams</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {examEnrollments.map((enr) => {
                  const ex = examMap.get(enr.examId);
                  return (
                    <div
                      key={enr.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {ex?.title ?? enr.examId}
                          </p>
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Unlocked
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {enr.enrollmentId} · Purchased {formatDate(enr.enrolledAt, true)} · Paid{' '}
                          {formatCoins(enr.coinsPaid)}
                        </p>
                      </div>
                      <Link to={`/exams/${enr.examId}`}>
                        <Button
                          size="sm"
                          variant="outline"
                          rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        >
                          Open Exam
                        </Button>
                      </Link>
                    </div>
                  );
                })}
              </div>
            )
          ) : mySeriesQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : seriesEnrollments.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-6 w-6" />}
              title="No purchased exam series yet"
              description="Unlock exam series bundles on the Exams page using your wallet coins."
              action={
                <Link to="/exams">
                  <Button>View Exam Series</Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {seriesEnrollments.map((enr) => {
                const ser = seriesMap.get(enr.seriesId);
                return (
                  <div
                    key={enr.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {ser?.title ?? enr.seriesId}
                        </p>
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Series Unlocked
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {enr.enrollmentId} · Purchased {formatDate(enr.enrolledAt, true)} · Paid{' '}
                        {formatCoins(enr.coinsPaid)}
                      </p>
                    </div>
                    <Link to="/exams">
                      <Button
                        size="sm"
                        variant="outline"
                        rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                      >
                        Go to Exams
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
