import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  Layers,
  Lock,
  Plus,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, isAdminRole, isStaffRole } from '@/lib/utils';
import { getExamScheduleState } from '@/lib/examDisplayIds';
import { AttemptStatus, ExamStatus } from '@/types/exam.types';
import { UserRole } from '@/types/auth.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CardGridSkeleton, Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { ExpandableDescriptionBox } from '@/components/ui/ExpandableDescriptionBox';
import { SeriesMaterialsTab, SeriesPracticeTab } from '@/components/exams/SeriesContentAndPracticePanel';
import { SeoHead } from '@/components/seo/SeoHead';
import { useStudySessionTracker } from '@/hooks/useStudySessionTracker';

const statusBadge = (status: ExamStatus) => {
  switch (status) {
    case ExamStatus.Active:
      return <Badge variant="success">Active</Badge>;
    case ExamStatus.Scheduled:
      return <Badge variant="primary">Scheduled</Badge>;
    case ExamStatus.Published:
      return <Badge variant="info">Published</Badge>;
    case ExamStatus.Completed:
      return <Badge variant="neutral">Completed</Badge>;
    default:
      return <Badge variant="warning">{ExamStatus[status] ?? 'Draft'}</Badge>;
  }
};

export function ExamSeriesDetailPage() {
  const { seriesId = '' } = useParams<{ seriesId: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);
  const isStudent = user?.role === UserRole.Student;

  const [examSearch, setExamSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [seriesTab, setSeriesTab] = useState<'exams' | 'materials' | 'practice'>('exams');
  const [buyConfirmOpen, setBuyConfirmOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedExamToAdd, setSelectedExamToAdd] = useState('');

  const seriesQuery = useQuery({
    queryKey: ['exam-series', 'exams', seriesId],
    queryFn: () => examsApi.getSeriesExams(seriesId),
    enabled: Boolean(seriesId),
  });

  const seriesAccessQuery = useQuery({
    queryKey: ['exam-series', 'access', seriesId],
    queryFn: () => enrollmentApi.checkSeriesAccess(seriesId),
    enabled: Boolean(seriesId) && isAuthenticated && !staff,
  });

  useStudySessionTracker({
    enabled: Boolean(seriesId) && isAuthenticated && !staff && Boolean(seriesAccessQuery?.data?.hasAccess),
    examSeriesId: seriesId,
    contentType: 'ExamSeries',
  });

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
    enabled: isAuthenticated && !staff,
  });

  const myAttemptsQuery = useQuery({
    queryKey: queryKeys.exams.userAttempts(user?.userId ?? ''),
    queryFn: () => attemptsApi.getUserAttempts(user!.userId),
    enabled: Boolean(user?.userId) && isStudent,
  });

  const allExamsForStaffQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
    enabled: staff && addModalOpen,
  });

  const buySeriesMutation = useMutation({
    mutationFn: () => enrollmentApi.buySeries(seriesId),
    onSuccess: (res) => {
      toast.success('Exam series enrolled!', res.message);
      setBuyConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.mySeries });
      queryClient.invalidateQueries({ queryKey: ['exam-series', 'access', seriesId] });
    },
    onError: (err) => toast.error('Enrollment failed', extractApiError(err).message),
  });

  const addExamMutation = useMutation({
    mutationFn: (examId: string) => examsApi.addExamToSeries(seriesId, examId),
    onSuccess: (res) => {
      toast.success('Exam linked to series', res.message);
      setAddModalOpen(false);
      setSelectedExamToAdd('');
      queryClient.invalidateQueries({ queryKey: ['exam-series', 'exams', seriesId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.series });
    },
    onError: (err) => toast.error('Could not add exam', extractApiError(err).message),
  });

  const removeExamMutation = useMutation({
    mutationFn: (examId: string) => examsApi.removeExamFromSeries(seriesId, examId),
    onSuccess: () => {
      toast.success('Exam removed from series');
      queryClient.invalidateQueries({ queryKey: ['exam-series', 'exams', seriesId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.series });
    },
    onError: (err) => toast.error('Could not remove exam', extractApiError(err).message),
  });

  const series = seriesQuery.data?.series;
  const exams = seriesQuery.data?.exams ?? [];

  const effectivePrice = useMemo(() => {
    if (!series) return 0;
    return series.discountPrice > 0 && series.discountPrice < series.price
      ? series.discountPrice
      : series.price;
  }, [series]);

  const isOwned =
    staff ||
    Boolean(seriesAccessQuery.data?.hasAccess) ||
    (isAuthenticated && effectivePrice === 0);
  const isSeriesPurchased = !staff && isAuthenticated && Boolean(seriesAccessQuery.data?.hasAccess);

  const attemptByExamId = useMemo(() => {
    const map = new Map<string, AttemptStatus>();
    (myAttemptsQuery.data ?? []).forEach((a) => map.set(a.examId, a.status));
    return map;
  }, [myAttemptsQuery.data]);

  const filteredExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    const list = q
      ? exams.filter(
          (ex) =>
            ex.title.toLowerCase().includes(q) ||
            ex.examId.toLowerCase().includes(q) ||
            (ex.description ?? '').toLowerCase().includes(q),
        )
      : [...exams];

    list.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return list;
  }, [exams, examSearch, sortOrder]);

  if (seriesQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-44 w-full" />
        <CardGridSkeleton count={3} />
      </div>
    );
  }

  if (seriesQuery.isError || !series) {
    return (
      <ErrorBanner
        error={seriesQuery.error}
        title="Exam series not found"
        onRetry={() => seriesQuery.refetch()}
      />
    );
  }

  const canManageSeries = admin || (staff && series.createdBy === user?.userId);

  return (
    <div className="space-y-6">
      <SeoHead
        title={`${series.title} (${series.seriesId}) — Exam Series | ExamSolution`}
        description={
          series.description ||
          `Practice and certification exam series "${series.title}" featuring ${exams.length} structured assessments.`
        }
        keywords={`${series.title}, ${series.seriesId}, exam series, mock tests, online assessment`}
        canonicalPath={`/exams/series/${series.seriesId}`}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: series.title,
          description: series.description || 'Structured online exam series',
          numberOfItems: exams.length,
          itemListElement: exams.map((ex, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${ex.title} (${ex.examId})`,
          })),
        }}
      />

      <PageHeader
        breadcrumbs={[{ label: 'Exam Series', to: '/exams' }, { label: series.seriesId }]}
        title={series.title}
        actions={
          <>
            <Link to="/exams">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                All Series
              </Button>
            </Link>
            {canManageSeries && (
              <>
                <Link to={`/exams/new?seriesId=${encodeURIComponent(series.seriesId)}`}>
                  <Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                    Create Exam in Series
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAddModalOpen(true)}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Link Unassigned
                </Button>
              </>
            )}
            {!staff &&
              (seriesAccessQuery.data?.hasAccess ? (
                <Badge variant="success" className="px-3 py-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Enrolled Series
                </Badge>
              ) : isAuthenticated ? (
                <Button
                  size="sm"
                  onClick={() => setBuyConfirmOpen(true)}
                  leftIcon={<Coins className="h-4 w-4" />}
                >
                  {effectivePrice > 0 ? `Enroll Series (${formatCoins(effectivePrice)})` : 'Enroll Free Series'}
                </Button>
              ) : (
                <Link to={`/login?from=${encodeURIComponent(`/exams/series/${series.seriesId}`)}`}>
                  <Button size="sm" leftIcon={<Coins className="h-4 w-4" />}>
                    Sign In to Enroll ({formatCoins(effectivePrice)})
                  </Button>
                </Link>
              ))}
          </>
        }
      />

      {isSeriesPurchased ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <div className="aspect-video w-20 sm:w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
              <ThumbnailImage src={series.thumbnailUrl} alt={series.title} kind="series" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="success">Enrolled Series</Badge>
                <span className="font-mono text-xs text-slate-500">{series.seriesId}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                {exams.length} exam(s) unlocked and ready to attempt
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
            <ThumbnailImage src={series.thumbnailUrl} alt={series.title} kind="series" />
          </div>
          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">
                <Layers className="h-3 w-3" />
                {series.seriesId}
              </Badge>
              <Badge variant={series.isPublished ? 'success' : 'warning'}>
                {series.isPublished ? 'Published' : 'Draft'}
              </Badge>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {exams.length} exam(s) inside this series
              </span>
            </div>
            <ExpandableDescriptionBox
              label="Series Description"
              text={series.description}
              fallback="Structured exam series featuring curated mock tests and assessments."
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Series Access Fee</span>
              <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                {formatCoins(effectivePrice)}
              </span>
            </div>
          </div>
        </div>
      )}

      {!isOwned && isAuthenticated && !staff && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            Enroll in <strong>{series.title}</strong> to unlock and attempt all {exams.length} exam(s) in this series.
          </span>
          <Button size="sm" onClick={() => setBuyConfirmOpen(true)} leftIcon={<Coins className="h-4 w-4" />}>
            Unlock Series ({formatCoins(effectivePrice)})
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          activeTab={seriesTab}
          onChange={(k) => setSeriesTab(k as 'exams' | 'materials' | 'practice')}
          tabs={[
            { id: 'exams', label: `Exams (${filteredExams.length})` },
            { id: 'materials', label: 'Materials & Notes' },
            ...(isOwned ? [{ id: 'practice' as const, label: 'Practice Tests' }] : []),
          ]}
        />
        {seriesTab === 'exams' && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="w-full sm:w-44">
              <Select
                aria-label="Sort exams by creation date"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                options={[
                  { label: 'Newest First', value: 'newest' },
                  { label: 'Oldest First', value: 'oldest' },
                ]}
              />
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Search exams inside series..."
                value={examSearch}
                onChange={(e) => setExamSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
          </div>
        )}
      </div>

      {seriesTab === 'materials' ? (
        <SeriesMaterialsTab seriesId={series.seriesId} canManage={canManageSeries} hasAccess={isOwned} />
      ) : seriesTab === 'practice' && isOwned ? (
        <SeriesPracticeTab seriesId={series.seriesId} />
      ) : filteredExams.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No exams in this series yet"
          description={
            canManageSeries
              ? 'Add exams to this series so enrolled students can attempt them.'
              : 'No exams are currently available inside this exam series.'
          }
          action={
            canManageSeries && (
              <Button onClick={() => setAddModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Add Exam to Series
              </Button>
            )
          }
        />
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filteredExams.map((exam, idx) => {
            const attemptStatus = attemptByExamId.get(exam.examId);
            const hasUsedAttempt = attemptStatus !== undefined && attemptStatus !== AttemptStatus.InProgress;
            const schedule = getExamScheduleState(exam.scheduledStartTime, exam.scheduledEndTime);
            return (
              <div
                key={exam.examId}
                className="flex flex-col gap-4 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-44 dark:bg-slate-800">
                    <ThumbnailImage src={exam.thumbnailUrl} alt={exam.title} kind="exam" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        #{idx + 1}
                      </span>
                      <Badge variant="neutral">{exam.examId}</Badge>
                      {statusBadge(exam.status)}
                      {hasUsedAttempt && <Badge variant="info">Attempt Used</Badge>}
                      {attemptStatus === AttemptStatus.InProgress && (
                        <Badge variant="warning">In Progress</Badge>
                      )}
                      {exam.settings?.requireProctoring && (
                        <Badge variant="warning">
                          <Shield className="h-3 w-3" /> Proctored
                        </Badge>
                      )}
                      {schedule.isBeforeStart && exam.scheduledStartTime && (
                        <Badge variant="warning">
                          <Lock className="h-3 w-3" /> Opens {formatDate(exam.scheduledStartTime, true)}
                        </Badge>
                      )}
                      {!schedule.isBeforeStart && schedule.isAfterEnd && (
                        <Badge variant="info">Schedule Ended · Open to Attempt</Badge>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {exam.title}
                    </h3>
                    <p className="line-clamp-1 text-sm text-slate-600 dark:text-slate-400">
                      {exam.description || 'Timed assessment inside this exam series.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {exam.durationMinutes}m
                      </span>
                      <span>{exam.questionCount} questions</span>
                      <span>
                        Pass: {exam.passingMarks}/{exam.totalMarks}
                      </span>
                      <span>
                        {exam.scheduledStartTime
                          ? `Starts: ${formatDate(exam.scheduledStartTime, true)}`
                          : 'Flexible start'}
                      </span>
                      {exam.scheduledEndTime && (
                        <span>End window: {formatDate(exam.scheduledEndTime, true)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-2 sm:w-auto">
                  {canManageSeries && (
                    <Button
                      size="xs"
                      variant="ghost"
                      aria-label="Remove exam from series"
                      onClick={() => removeExamMutation.mutate(exam.examId)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  )}
                  {!isAuthenticated ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        navigate(`/login?from=${encodeURIComponent(`/exams/series/${series.seriesId}`)}`)
                      }
                      leftIcon={<Lock className="h-3.5 w-3.5" />}
                    >
                      Sign In
                    </Button>
                  ) : !isOwned ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setBuyConfirmOpen(true)}
                      leftIcon={<Lock className="h-3.5 w-3.5" />}
                    >
                      Enroll Series
                    </Button>
                  ) : schedule.isBeforeStart && !staff ? (
                    <Button size="sm" variant="outline" disabled leftIcon={<Lock className="h-3.5 w-3.5" />}>
                      Locked Until Start
                    </Button>
                  ) : (
                    <Link to={`/exams/${exam.examId}`}>
                      <Button size="sm">
                        {hasUsedAttempt
                          ? 'View Status'
                          : attemptStatus === AttemptStatus.InProgress
                            ? 'Resume Exam'
                            : 'Open Exam'}
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={`Add Exam to ${series.seriesId}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedExamToAdd}
              isLoading={addExamMutation.isPending}
              onClick={() => selectedExamToAdd && addExamMutation.mutate(selectedExamToAdd)}
            >
              Link Exam
            </Button>
          </>
        }
      >
        <Select
          label="Select Exam"
          placeholder="Choose an exam..."
          value={selectedExamToAdd}
          onChange={(e) => setSelectedExamToAdd(e.target.value)}
          options={(allExamsForStaffQuery.data ?? [])
            .filter((e) => !e.examSeriesId && !e.courseId && !series.examIds.includes(e.examId))
            .map((e) => ({
              label: `${e.examId} — ${e.title}`,
              value: e.examId,
            }))}
        />
      </Modal>

      <ConfirmDialog
        open={buyConfirmOpen}
        onClose={() => setBuyConfirmOpen(false)}
        onConfirm={() => buySeriesMutation.mutate()}
        variant="primary"
        title="Enroll in Exam Series"
        confirmLabel={effectivePrice > 0 ? `Pay ${formatCoins(effectivePrice)}` : 'Enroll Free'}
        isLoading={buySeriesMutation.isPending}
        message={`Unlock "${series.title}" (${exams.length} linked exam(s)) for ${formatCoins(effectivePrice)}. Wallet balance: ${walletQuery.data?.balance ?? 0} Coins.`}
      />
    </div>
  );
}
