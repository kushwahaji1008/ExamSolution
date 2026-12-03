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
import { AttemptStatus, ExamStatus } from '@/types/exam.types';
import { UserRole } from '@/types/auth.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CardGridSkeleton, Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { SeoHead } from '@/components/seo/SeoHead';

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

  const attemptByExamId = useMemo(() => {
    const map = new Map<string, AttemptStatus>();
    (myAttemptsQuery.data ?? []).forEach((a) => map.set(a.examId, a.status));
    return map;
  }, [myAttemptsQuery.data]);

  const filteredExams = useMemo(() => {
    if (!examSearch.trim()) return exams;
    const q = examSearch.trim().toLowerCase();
    return exams.filter(
      (ex) =>
        ex.title.toLowerCase().includes(q) ||
        ex.examId.toLowerCase().includes(q) ||
        (ex.description ?? '').toLowerCase().includes(q),
    );
  }, [exams, examSearch]);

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
        description={series.description || 'Curated multi-exam preparation & assessment track.'}
        actions={
          <>
            <Link to="/exams">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                All Series
              </Button>
            </Link>
            {canManageSeries && (
              <Button
                size="sm"
                onClick={() => setAddModalOpen(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Exam
              </Button>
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

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="h-44 w-full overflow-hidden bg-slate-100 sm:h-52 dark:bg-slate-800">
          <ThumbnailImage src={series.thumbnailUrl} alt={series.title} kind="series" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">
              <Layers className="h-3 w-3" />
              {series.seriesId}
            </Badge>
            <Badge variant={series.isPublished ? 'success' : 'warning'}>
              {series.isPublished ? 'Published' : 'Draft'}
            </Badge>
            <span>{exams.length} exam(s) inside this series</span>
          </div>
          <span className="font-bold text-indigo-600 dark:text-indigo-400">
            {formatCoins(effectivePrice)}
          </span>
        </div>
      </div>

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
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Exams Inside This Series ({filteredExams.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Open any exam below to inspect marking rules and begin your single attempt.
          </p>
        </div>
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search exams inside series..."
            value={examSearch}
            onChange={(e) => setExamSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
      </div>

      {filteredExams.length === 0 ? (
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredExams.map((exam) => {
            const attemptStatus = attemptByExamId.get(exam.examId);
            const hasUsedAttempt = attemptStatus !== undefined && attemptStatus !== AttemptStatus.InProgress;
            return (
              <Card key={exam.examId} className="flex flex-col justify-between overflow-hidden">
                <div className="h-36 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <ThumbnailImage src={exam.thumbnailUrl} alt={exam.title} kind="exam" />
                </div>
                <CardBody className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="neutral">{exam.examId}</Badge>
                      <div className="flex items-center gap-1.5">
                        {hasUsedAttempt && <Badge variant="info">Attempt Used</Badge>}
                        {attemptStatus === AttemptStatus.InProgress && (
                          <Badge variant="warning">In Progress</Badge>
                        )}
                        {statusBadge(exam.status)}
                      </div>
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-lg font-bold text-slate-900 dark:text-white">
                      {exam.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {exam.description || 'Timed assessment inside this exam series.'}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {exam.durationMinutes}m
                      </span>
                      <span>{exam.questionCount} questions</span>
                      <span>
                        Pass: {exam.passingMarks}/{exam.totalMarks}
                      </span>
                      {exam.settings?.requireProctoring && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-600">
                          <Shield className="h-3.5 w-3.5" />
                          Proctored
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="text-xs text-slate-400">
                      {exam.scheduledStartTime ? formatDate(exam.scheduledStartTime) : 'Flexible schedule'}
                    </span>
                    <div className="flex items-center gap-1.5">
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
                      ) : (
                        <Link to={`/exams/${exam.examId}`}>
                          <Button size="sm">
                            {hasUsedAttempt ? 'View Status' : attemptStatus === AttemptStatus.InProgress ? 'Resume Exam' : 'Open Exam'}
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </CardBody>
              </Card>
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
            .filter((e) => !series.examIds.includes(e.examId))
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
