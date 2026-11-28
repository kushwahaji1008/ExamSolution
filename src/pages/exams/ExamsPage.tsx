import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  Layers,
  Plus,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, isStaffRole } from '@/lib/utils';
import { createExamSeriesSchema, type CreateExamSeriesFormValues } from '@/schemas/exam.schemas';
import { ExamStatus, ExamType, type ExamDto, type ExamSeries } from '@/types/exam.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { AutoGenerateExamModal } from '@/components/exams/AutoGenerateExamModal';

const examStatusBadge = (status: ExamStatus) => {
  switch (status) {
    case ExamStatus.Active:
      return <Badge variant="success">Active</Badge>;
    case ExamStatus.Scheduled:
      return <Badge variant="primary">Scheduled</Badge>;
    case ExamStatus.Published:
      return <Badge variant="info">Published</Badge>;
    case ExamStatus.Completed:
      return <Badge variant="neutral">Completed</Badge>;
    case ExamStatus.Cancelled:
      return <Badge variant="danger">Cancelled</Badge>;
    default:
      return <Badge variant="warning">{ExamStatus[status] ?? 'Draft'}</Badge>;
  }
};

export function ExamsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [tab, setTab] = useState<'all' | 'active' | 'upcoming' | 'series'>('all');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const [autoCreateOpen, setAutoCreateOpen] = useState(false);
  const [linkExamModalSeriesId, setLinkExamModalSeriesId] = useState<string | null>(null);
  const [selectedExamToLink, setSelectedExamToLink] = useState('');
  const [seriesToBuy, setSeriesToBuy] = useState<ExamSeries | null>(null);

  const myExamsQuery = useQuery({
    queryKey: queryKeys.exams.myPurchases,
    queryFn: enrollmentApi.getMyExams,
    enabled: !staff,
  });

  const mySeriesQuery = useQuery({
    queryKey: queryKeys.exams.mySeries,
    queryFn: enrollmentApi.getMySeries,
    enabled: !staff,
  });

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
    enabled: !staff,
  });

  const allExamsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
  });

  const activeExamsQuery = useQuery({
    queryKey: queryKeys.exams.active,
    queryFn: examsApi.getActive,
  });

  const upcomingExamsQuery = useQuery({
    queryKey: queryKeys.exams.upcoming,
    queryFn: examsApi.getUpcoming,
  });

  const seriesQuery = useQuery({
    queryKey: queryKeys.exams.series,
    queryFn: examsApi.getAllSeries,
  });

  const seriesForm = useForm<CreateExamSeriesFormValues>({
    resolver: zodResolver(createExamSeriesSchema),
    defaultValues: { title: '', description: '', price: 0 },
  });

  const createSeriesMutation = useMutation({
    mutationFn: examsApi.createSeries,
    onSuccess: () => {
      toast.success('Exam series created');
      seriesForm.reset();
      setSeriesModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.series });
    },
    onError: (err) => toast.error('Failed to create series', extractApiError(err).message),
  });

  const addExamToSeriesMutation = useMutation({
    mutationFn: ({ seriesId, examId }: { seriesId: string; examId: string }) =>
      examsApi.addExamToSeries(seriesId, examId),
    onSuccess: (res) => {
      toast.success('Exam added to series', res.message);
      setLinkExamModalSeriesId(null);
      setSelectedExamToLink('');
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.series });
    },
    onError: (err) => toast.error('Could not add exam', extractApiError(err).message),
  });

  const buySeriesMutation = useMutation({
    mutationFn: (seriesId: string) => enrollmentApi.buySeries(seriesId),
    onSuccess: (res) => {
      toast.success('Exam series unlocked!', res.message);
      setSeriesToBuy(null);
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.mySeries });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.myPurchases });
    },
    onError: (err) => toast.error('Purchase failed', extractApiError(err).message),
  });

  const ownedSeriesIds = useMemo(
    () => new Set((mySeriesQuery.data ?? []).map((s) => s.seriesId)),
    [mySeriesQuery.data],
  );

  const ownedExamIds = useMemo(() => {
    const ids = new Set((myExamsQuery.data ?? []).map((e) => e.examId));
    (seriesQuery.data ?? []).forEach((ser) => {
      if (ownedSeriesIds.has(ser.seriesId)) {
        ser.examIds.forEach((eid) => ids.add(eid));
      }
    });
    return ids;
  }, [myExamsQuery.data, seriesQuery.data, ownedSeriesIds]);

  const activeList: ExamDto[] = useMemo(() => {
    const source =
      tab === 'active'
        ? activeExamsQuery.data ?? []
        : tab === 'upcoming'
          ? upcomingExamsQuery.data ?? []
          : allExamsQuery.data ?? [];

    return source.filter((exam) => {
      if (typeFilter !== '' && exam.type !== Number(typeFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matches =
          exam.title.toLowerCase().includes(q) ||
          exam.examId.toLowerCase().includes(q) ||
          exam.description.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [tab, allExamsQuery.data, activeExamsQuery.data, upcomingExamsQuery.data, typeFilter, search]);

  const isLoading =
    tab === 'series'
      ? seriesQuery.isLoading
      : allExamsQuery.isLoading || activeExamsQuery.isLoading || upcomingExamsQuery.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exams & Test Series"
        description="Manage assessments, launch active exams, or bundle exams into structured series."
        actions={
          staff && (
            <>
              <Button
                variant="outline"
                onClick={() => setSeriesModalOpen(true)}
                leftIcon={<Layers className="h-4 w-4" />}
              >
                New Series
              </Button>
              <Button
                variant="outline"
                onClick={() => setAutoCreateOpen(true)}
                leftIcon={<Sparkles className="h-4 w-4" />}
              >
                Auto-Create Exam
              </Button>
              <Link to="/exams/new">
                <Button leftIcon={<Plus className="h-4 w-4" />}>Create Exam</Button>
              </Link>
            </>
          )
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: 'all', label: 'All Visible', count: allExamsQuery.data?.length ?? 0 },
            { id: 'active', label: 'Active Now', count: activeExamsQuery.data?.length ?? 0 },
            { id: 'upcoming', label: 'Upcoming', count: upcomingExamsQuery.data?.length ?? 0 },
            { id: 'series', label: 'Exam Series', count: seriesQuery.data?.length ?? 0 },
          ]}
        />

        {tab !== 'series' && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Input
              placeholder="Search exams..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              placeholder="All Exam Types"
              options={[
                { label: 'MCQ', value: ExamType.MCQ },
                { label: 'Subjective', value: ExamType.Subjective },
                { label: 'Mixed', value: ExamType.Mixed },
                { label: 'Code Evaluation', value: ExamType.CodeEvaluation },
              ]}
            />
          </div>
        )}
      </div>

      {allExamsQuery.isError && (
        <ErrorBanner error={allExamsQuery.error} onRetry={() => allExamsQuery.refetch()} />
      )}

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : tab === 'series' ? (
        (seriesQuery.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Layers className="h-6 w-6" />}
            title="No exam series created yet"
            description="Group multiple exams into an Exam Series bundle."
            action={
              staff && (
                <Button onClick={() => setSeriesModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                  Create Exam Series
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(seriesQuery.data ?? []).map((series) => {
              const effectivePrice =
                series.discountPrice > 0 && series.discountPrice < series.price
                  ? series.discountPrice
                  : series.price;
              const isOwned = ownedSeriesIds.has(series.seriesId);
              return (
              <Card key={series.seriesId}>
                <CardBody className="flex h-full flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="info">{series.seriesId}</Badge>
                        {isOwned && (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Owned
                          </Badge>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900 dark:text-white">
                        <Coins className="h-3.5 w-3.5 text-amber-500" />
                        {formatCoins(effectivePrice)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                      {series.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                      {series.description || 'Multi-exam preparation series.'}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {series.examIds.length === 0 ? (
                        <span className="text-xs text-slate-400">No exams linked yet</span>
                      ) : (
                        series.examIds.map((exId) => (
                          <Link key={exId} to={`/exams/${exId}`}>
                            <Badge variant="primary" className="cursor-pointer hover:opacity-80">
                              {exId}
                            </Badge>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>

                  {staff ? (
                    <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => setLinkExamModalSeriesId(series.seriesId)}
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                      >
                        Add Exam to Series
                      </Button>
                    </div>
                  ) : !isOwned ? (
                    <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => setSeriesToBuy(series)}
                        leftIcon={<Coins className="h-3.5 w-3.5" />}
                      >
                        {effectivePrice > 0 ? `Buy Series (${formatCoins(effectivePrice)})` : 'Enroll Free Series'}
                      </Button>
                    </div>
                  ) : null}
                </CardBody>
              </Card>
            );
            })}
          </div>
        )
      ) : activeList.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No exams available"
          description={
            staff
              ? 'Create a new exam and activate it so students can take it.'
              : 'No active or scheduled exams are available right now.'
          }
          action={
            staff && (
              <Link to="/exams/new">
                <Button leftIcon={<Plus className="h-4 w-4" />}>Create Exam</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {activeList.map((exam) => {
            const effectivePrice =
              (exam.discountPrice ?? 0) > 0 && (exam.discountPrice ?? 0) < (exam.price ?? 0)
                ? exam.discountPrice
                : (exam.price ?? 0);
            const isOwned = ownedExamIds.has(exam.examId);
            return (
            <Card key={exam.examId} className="flex flex-col justify-between transition-all hover:border-indigo-300 dark:hover:border-indigo-700">
              <CardBody className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral">{exam.examId}</Badge>
                      {isOwned && !staff && (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Unlocked
                        </Badge>
                      )}
                    </div>
                    {examStatusBadge(exam.status)}
                  </div>

                  <Link to={`/exams/${exam.examId}`} className="mt-3 block">
                    <h3 className="line-clamp-2 text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400">
                      {exam.title}
                    </h3>
                  </Link>

                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {exam.description || 'Assessment ready for delivery.'}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {exam.durationMinutes}m
                    </span>
                    <span>{exam.questionCount} questions</span>
                    <span>Pass: {exam.passingMarks}/{exam.totalMarks}</span>
                    {exam.settings?.requireProctoring && (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                        <Shield className="h-3.5 w-3.5" />
                        Proctored
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white">
                      <Coins className="h-3.5 w-3.5 text-amber-500" />
                      {formatCoins(effectivePrice)}
                    </span>
                    <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex">
                      ·
                      <Calendar className="h-3 w-3" />
                      {exam.scheduledStartTime ? formatDate(exam.scheduledStartTime) : 'Unscheduled'}
                    </span>
                  </div>
                  <Link to={`/exams/${exam.examId}`}>
                    <Button size="sm">
                      {!staff && effectivePrice > 0 && !isOwned ? 'Unlock & Take' : 'Open Exam'}
                    </Button>
                  </Link>
                </div>
              </CardBody>
            </Card>
          );
          })}
        </div>
      )}

      {/* Create Series Modal */}
      <Modal
        open={seriesModalOpen}
        onClose={() => setSeriesModalOpen(false)}
        title="Create Exam Series"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setSeriesModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-series-form" isLoading={createSeriesMutation.isPending}>
              Create Series
            </Button>
          </>
        }
      >
        <form
          id="create-series-form"
          onSubmit={seriesForm.handleSubmit((vals) => createSeriesMutation.mutate(vals))}
          className="space-y-4"
        >
          <Input
            label="Series Title"
            placeholder="e.g. Full-Stack Certification Track"
            error={seriesForm.formState.errors.title?.message}
            {...seriesForm.register('title')}
          />
          <Textarea
            label="Description"
            placeholder="Describe what this exam bundle covers..."
            {...seriesForm.register('description')}
          />
          <Input
            label="Price (Coins, 0–1000)"
            type="number"
            min={0}
            max={1000}
            error={seriesForm.formState.errors.price?.message}
            {...seriesForm.register('price')}
          />
        </form>
      </Modal>

      {/* Link Exam to Series Modal */}
      <Modal
        open={Boolean(linkExamModalSeriesId)}
        onClose={() => setLinkExamModalSeriesId(null)}
        title={`Link Exam to ${linkExamModalSeriesId ?? ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setLinkExamModalSeriesId(null)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedExamToLink}
              isLoading={addExamToSeriesMutation.isPending}
              onClick={() =>
                linkExamModalSeriesId &&
                addExamToSeriesMutation.mutate({
                  seriesId: linkExamModalSeriesId,
                  examId: selectedExamToLink,
                })
              }
            >
              Link Exam
            </Button>
          </>
        }
      >
        <Select
          label="Select Exam"
          placeholder="Choose an exam..."
          value={selectedExamToLink}
          onChange={(e) => setSelectedExamToLink(e.target.value)}
          options={(allExamsQuery.data ?? []).map((e) => ({
            label: `${e.examId} — ${e.title}`,
            value: e.examId,
          }))}
        />
      </Modal>

      {/* Auto-Create Random Exam Modal */}
      <AutoGenerateExamModal
        open={autoCreateOpen}
        onClose={() => setAutoCreateOpen(false)}
        mode="create-exam"
        onExamAutoCreated={(exam) => navigate(`/exams/${exam.examId}`)}
      />

      {seriesToBuy && (
        <ConfirmDialog
          open={Boolean(seriesToBuy)}
          onClose={() => setSeriesToBuy(null)}
          onConfirm={() => buySeriesMutation.mutate(seriesToBuy.seriesId)}
          variant="primary"
          title="Unlock Exam Series"
          confirmLabel={`Pay ${formatCoins(seriesToBuy.discountPrice > 0 && seriesToBuy.discountPrice < seriesToBuy.price ? seriesToBuy.discountPrice : seriesToBuy.price)}`}
          isLoading={buySeriesMutation.isPending}
          message={`Unlock "${seriesToBuy.title}" (${seriesToBuy.examIds.length} exam(s)) for ${formatCoins(seriesToBuy.discountPrice > 0 && seriesToBuy.discountPrice < seriesToBuy.price ? seriesToBuy.discountPrice : seriesToBuy.price)}. Your current wallet balance is ${walletQuery.data?.balance ?? 0} Coins.`}
        />
      )}
    </div>
  );
}
