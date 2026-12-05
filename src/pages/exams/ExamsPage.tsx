import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  Edit3,
  Globe,
  Layers,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, isAdminRole, isStaffRole } from '@/lib/utils';
import { createExamSeriesSchema, type CreateExamSeriesFormValues } from '@/schemas/exam.schemas';
import { ExamStatus, ExamType, type ExamDto, type ExamSeries } from '@/types/exam.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { ThumbnailField } from '@/components/ui/ThumbnailField';
import { AutoGenerateExamModal } from '@/components/exams/AutoGenerateExamModal';
import { SeoHead } from '@/components/seo/SeoHead';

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
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const [tab, setTab] = useState<'series' | 'enrolled' | 'manage-exams'>('series');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [typeFilter, setTypeFilter] = useState('');

  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const [editingSeries, setEditingSeries] = useState<ExamSeries | null>(null);
  const [seriesToDelete, setSeriesToDelete] = useState<ExamSeries | null>(null);
  const [autoCreateOpen, setAutoCreateOpen] = useState(false);
  const [linkExamModalSeriesId, setLinkExamModalSeriesId] = useState<string | null>(null);
  const [selectedExamToLink, setSelectedExamToLink] = useState('');
  const [seriesToBuy, setSeriesToBuy] = useState<ExamSeries | null>(null);

  const mySeriesQuery = useQuery({
    queryKey: queryKeys.exams.mySeries,
    queryFn: enrollmentApi.getMySeries,
    enabled: isAuthenticated && !staff,
  });

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
    enabled: isAuthenticated && !staff,
  });

  const allExamsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
    enabled: staff,
  });

  const seriesQuery = useQuery({
    queryKey: ['exam-series', 'all', debouncedSearch.trim()],
    queryFn: () => examsApi.searchSeries(debouncedSearch),
  });

  const seriesForm = useForm<CreateExamSeriesFormValues>({
    resolver: zodResolver(createExamSeriesSchema),
    defaultValues: {
      title: '',
      description: '',
      thumbnailUrl: '',
      price: 0,
      discountPrice: 0,
      isPublished: true,
    },
  });

  const openCreateSeriesModal = () => {
    setEditingSeries(null);
    seriesForm.reset({
      title: '',
      description: '',
      thumbnailUrl: '',
      price: 0,
      discountPrice: 0,
      isPublished: true,
    });
    setSeriesModalOpen(true);
  };

  const openEditSeriesModal = (series: ExamSeries) => {
    setEditingSeries(series);
    seriesForm.reset({
      title: series.title,
      description: series.description ?? '',
      thumbnailUrl: series.thumbnailUrl ?? '',
      price: series.price ?? 0,
      discountPrice: series.discountPrice ?? 0,
      isPublished: series.isPublished ?? false,
    });
    setSeriesModalOpen(true);
  };

  const saveSeriesMutation = useMutation({
    mutationFn: async (vals: CreateExamSeriesFormValues) => {
      if (editingSeries) {
        return examsApi.updateSeries(editingSeries.seriesId, {
          title: vals.title.trim(),
          description: vals.description ?? '',
          thumbnailUrl: vals.thumbnailUrl?.trim() ?? '',
          price: vals.price,
          discountPrice: vals.discountPrice ?? 0,
          isPublished: vals.isPublished ?? false,
          examIds: editingSeries.examIds,
        });
      }
      return examsApi.createSeries({
        title: vals.title.trim(),
        description: vals.description ?? '',
        thumbnailUrl: vals.thumbnailUrl?.trim() ?? '',
        price: vals.price,
        discountPrice: vals.discountPrice ?? 0,
        isPublished: vals.isPublished ?? true,
      });
    },
    onSuccess: () => {
      toast.success(editingSeries ? 'Exam series updated' : 'Exam series created');
      seriesForm.reset();
      setEditingSeries(null);
      setSeriesModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['exam-series'] });
    },
    onError: (err) => toast.error('Failed to save series', extractApiError(err).message),
  });

  const togglePublishSeriesMutation = useMutation({
    mutationFn: ({ seriesId, publish }: { seriesId: string; publish: boolean }) =>
      publish ? examsApi.publishSeries(seriesId) : examsApi.unpublishSeries(seriesId),
    onSuccess: (_, vars) => {
      toast.success(vars.publish ? 'Exam series published' : 'Exam series unpublished');
      queryClient.invalidateQueries({ queryKey: ['exam-series'] });
    },
    onError: (err) => toast.error('Status update failed', extractApiError(err).message),
  });

  const deleteSeriesMutation = useMutation({
    mutationFn: (seriesId: string) => examsApi.deleteSeries(seriesId),
    onSuccess: () => {
      toast.success('Exam series deleted');
      setSeriesToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['exam-series'] });
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  const addExamToSeriesMutation = useMutation({
    mutationFn: ({ seriesId, examId }: { seriesId: string; examId: string }) =>
      examsApi.addExamToSeries(seriesId, examId),
    onSuccess: (res) => {
      toast.success('Exam added to series', res.message);
      setLinkExamModalSeriesId(null);
      setSelectedExamToLink('');
      queryClient.invalidateQueries({ queryKey: ['exam-series'] });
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
      queryClient.invalidateQueries({ queryKey: ['exam-series'] });
    },
    onError: (err) => toast.error('Purchase failed', extractApiError(err).message),
  });

  const ownedSeriesIds = useMemo(
    () => new Set((mySeriesQuery.data ?? []).map((s) => s.seriesId)),
    [mySeriesQuery.data],
  );

  const visibleSeries = useMemo(() => {
    const all = seriesQuery.data ?? [];
    const base = tab === 'enrolled' ? all.filter((s) => ownedSeriesIds.has(s.seriesId)) : all;
    if (!search.trim()) return base;
    const q = search.trim().toLowerCase();
    return base.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.seriesId.toLowerCase().includes(q) ||
        (s.id ?? '').toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q),
    );
  }, [seriesQuery.data, tab, ownedSeriesIds, search]);

  const enrolledSeriesCount = useMemo(
    () => (seriesQuery.data ?? []).filter((s) => ownedSeriesIds.has(s.seriesId)).length,
    [seriesQuery.data, ownedSeriesIds],
  );

  const staffExamList: ExamDto[] = useMemo(() => {
    if (!staff) return [];
    const source = allExamsQuery.data ?? [];
    return source.filter((exam) => {
      if (typeFilter !== '' && exam.type !== Number(typeFilter)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches =
          exam.title.toLowerCase().includes(q) ||
          exam.examId.toLowerCase().includes(q) ||
          (exam.description ?? '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [staff, allExamsQuery.data, typeFilter, search]);

  const seriesTabItems = staff
    ? [
        { id: 'series' as const, label: 'Exam Series', count: seriesQuery.data?.length ?? 0 },
        { id: 'manage-exams' as const, label: 'Manage Exams (For Linking)', count: allExamsQuery.data?.length ?? 0 },
      ]
    : isAuthenticated
      ? [
          { id: 'series' as const, label: 'All Exam Series', count: seriesQuery.data?.length ?? 0 },
          { id: 'enrolled' as const, label: 'Enrolled Exam Series', count: enrolledSeriesCount },
        ]
      : [{ id: 'series' as const, label: 'All Exam Series', count: seriesQuery.data?.length ?? 0 }];

  const isLoading = tab === 'manage-exams' ? allExamsQuery.isLoading : seriesQuery.isLoading;

  return (
    <div className="space-y-6">
      <SeoHead
        title="Exam Series & Practice Tracks | ExamSolution"
        description="Browse and enroll in Exam Series by name or Series ID. Click any Exam Series to open all structured mock tests and assessments inside."
        keywords="exam series, mock tests, test series, practice exams, EXS exam bundle"
        canonicalPath="/exams"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'ExamSolution Exam Series Catalog',
          numberOfItems: visibleSeries.length,
          itemListElement: visibleSeries.slice(0, 20).map((s, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${s.title} (${s.seriesId})`,
            url: typeof window !== 'undefined' ? `${window.location.origin}/exams/series/${s.seriesId}` : `/exams/series/${s.seriesId}`,
          })),
        }}
      />

      <PageHeader
        title="Exam Series"
        description={
          staff
            ? 'Create Exam Series bundles, search series by name or ID, and link exams to Courses or Series.'
            : 'Explore structured Exam Series by name or ID, manage your enrolled series, and click any series to open all exams inside.'
        }
        actions={
          staff && (
            <>
              <Button
                variant="outline"
                onClick={openCreateSeriesModal}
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
        <Tabs activeTab={tab} onChange={setTab} tabs={seriesTabItems} />

        <div className={tab === 'manage-exams' ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2' : 'w-full lg:w-80'}>
          <Input
            placeholder={
              tab === 'manage-exams'
                ? 'Search exams by title or ID...'
                : 'Search exam series by name or ID (EXS-...)...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
          {tab === 'manage-exams' && (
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
          )}
        </div>
      </div>

      {seriesQuery.isError && (
        <ErrorBanner error={seriesQuery.error} onRetry={() => seriesQuery.refetch()} />
      )}

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : tab !== 'manage-exams' ? (
        visibleSeries.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-6 w-6" />}
            title={
              tab === 'enrolled'
                ? 'No enrolled exam series yet'
                : 'No matching exam series found'
            }
            description={
              tab === 'enrolled'
                ? 'Browse Exam Series and enroll to unlock all exams inside them.'
                : search.trim()
                  ? `No exam series matched "${search}". Try another title or EXS ID.`
                  : 'Exam series will appear here once published.'
            }
            action={
              tab === 'enrolled' ? (
                <Button variant="outline" onClick={() => setTab('series')}>
                  Browse Exam Series
                </Button>
              ) : staff ? (
                <Button onClick={openCreateSeriesModal} leftIcon={<Plus className="h-4 w-4" />}>
                  Create Exam Series
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {visibleSeries.map((series) => {
              const effectivePrice =
                series.discountPrice > 0 && series.discountPrice < series.price
                  ? series.discountPrice
                  : series.price;
              const isOwned = ownedSeriesIds.has(series.seriesId);
              const canManageSeries = admin || (staff && series.createdBy === user?.userId);

              return (
                <Card
                  key={series.seriesId}
                  className="flex flex-col overflow-hidden transition-all hover:border-indigo-300 dark:hover:border-indigo-700"
                >
                  <Link
                    to={`/exams/series/${series.seriesId}`}
                    className="block aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
                  >
                    <ThumbnailImage src={series.thumbnailUrl} alt={series.title} kind="series" />
                  </Link>
                  <CardBody className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="info">{series.seriesId}</Badge>
                          {staff && (
                            <Badge variant={series.isPublished ? 'success' : 'warning'}>
                              {series.isPublished ? 'Published' : 'Draft'}
                            </Badge>
                          )}
                          {isOwned && (
                            <Badge variant="success">
                              <CheckCircle2 className="h-3 w-3" />
                              Enrolled
                            </Badge>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900 dark:text-white">
                          <Coins className="h-3.5 w-3.5 text-amber-500" />
                          {formatCoins(effectivePrice)}
                        </span>
                      </div>

                      <Link to={`/exams/series/${series.seriesId}`} className="mt-3 block">
                        <h3 className="text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400">
                          {series.title}
                        </h3>
                      </Link>

                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                        {series.description || 'Structured multi-exam assessment track.'}
                      </p>

                      <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        {series.examIds.length} exam(s) inside this series
                      </p>
                    </div>

                    {canManageSeries ? (
                      <div className="mt-5 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <Link to={`/exams/series/${series.seriesId}`} className="block">
                          <Button
                            size="xs"
                            variant="primary"
                            className="w-full"
                            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          >
                            Open Series Exams ({series.examIds.length})
                          </Button>
                        </Link>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => openEditSeriesModal(series)}
                            leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                          >
                            Edit
                          </Button>
                          <Button
                            size="xs"
                            variant={series.isPublished ? 'outline' : 'success'}
                            onClick={() =>
                              togglePublishSeriesMutation.mutate({
                                seriesId: series.seriesId,
                                publish: !series.isPublished,
                              })
                            }
                            leftIcon={<Globe className="h-3.5 w-3.5" />}
                          >
                            {series.isPublished ? 'Unpublish' : 'Publish'}
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="xs"
                            variant="outline"
                            className="flex-1"
                            onClick={() => setLinkExamModalSeriesId(series.seriesId)}
                            leftIcon={<Plus className="h-3.5 w-3.5" />}
                          >
                            Add Exam
                          </Button>
                          <Button
                            size="xs"
                            variant="danger"
                            onClick={() => setSeriesToDelete(series)}
                            aria-label="Delete series"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <Link to={`/exams/series/${series.seriesId}`} className="flex-1">
                          <Button
                            size="sm"
                            variant={isOwned ? 'primary' : 'outline'}
                            className="w-full"
                            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          >
                            View Exams ({series.examIds.length})
                          </Button>
                        </Link>
                        {isAuthenticated && !staff && !isOwned && (
                          <Button
                            size="sm"
                            onClick={() => setSeriesToBuy(series)}
                            leftIcon={<Coins className="h-3.5 w-3.5" />}
                          >
                            Enroll
                          </Button>
                        )}
                      </div>
                    )}
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )
      ) : staffExamList.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No exams created yet"
          description="Create an exam and link it to a Course or Exam Series so students can access it."
          action={
            <Link to="/exams/new">
              <Button leftIcon={<Plus className="h-4 w-4" />}>Create Exam</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {staffExamList.map((exam) => (
            <Card
              key={exam.examId}
              className="flex flex-col justify-between overflow-hidden transition-all hover:border-indigo-300 dark:hover:border-indigo-700"
            >
              <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <ThumbnailImage src={exam.thumbnailUrl} alt={exam.title} kind="exam" />
              </div>
              <CardBody className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral">{exam.examId}</Badge>
                    {examStatusBadge(exam.status)}
                  </div>

                  <Link to={`/exams/${exam.examId}`} className="mt-3 block">
                    <h3 className="line-clamp-2 text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400">
                      {exam.title}
                    </h3>
                  </Link>

                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {exam.description || 'Assessment ready for Course or Exam Series linking.'}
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
                      <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                        <Shield className="h-3.5 w-3.5" />
                        Proctored
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Badge variant={exam.courseId ? 'info' : 'warning'}>
                      {exam.courseId ? `Course: ${exam.courseId}` : 'Link to Course / Series'}
                    </Badge>
                    <span className="hidden items-center gap-1 sm:inline-flex">
                      <Calendar className="h-3 w-3" />
                      {exam.scheduledStartTime ? formatDate(exam.scheduledStartTime) : 'Unscheduled'}
                    </span>
                  </div>
                  <Link to={`/exams/${exam.examId}`}>
                    <Button size="sm">Manage Exam</Button>
                  </Link>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Series Modal */}
      <Modal
        open={seriesModalOpen}
        onClose={() => {
          setSeriesModalOpen(false);
          setEditingSeries(null);
        }}
        title={editingSeries ? `Edit Exam Series (${editingSeries.seriesId})` : 'Create Exam Series'}
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setSeriesModalOpen(false);
                setEditingSeries(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="create-series-form" isLoading={saveSeriesMutation.isPending}>
              {editingSeries ? 'Save Changes' : 'Create Series'}
            </Button>
          </>
        }
      >
        <form
          id="create-series-form"
          onSubmit={seriesForm.handleSubmit((vals) => saveSeriesMutation.mutate(vals))}
          className="space-y-4"
        >
          <Input
            label="Series Title*"
            placeholder="e.g. Full-Stack Certification Track"
            error={seriesForm.formState.errors.title?.message}
            {...seriesForm.register('title')}
          />
          <Textarea
            label="Description"
            placeholder="Describe what this exam bundle covers..."
            {...seriesForm.register('description')}
          />
          <ThumbnailField
            label="Series Thumbnail (Optional — uses default image if omitted)"
            kind="series"
            value={seriesForm.watch('thumbnailUrl')}
            onChange={(url) => seriesForm.setValue('thumbnailUrl', url, { shouldDirty: true })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Price (Coins)"
              type="number"
              min={0}
              max={1000000}
              error={seriesForm.formState.errors.price?.message}
              {...seriesForm.register('price')}
            />
            <Input
              label="Discount Price (Optional)"
              type="number"
              min={0}
              max={1000000}
              error={seriesForm.formState.errors.discountPrice?.message}
              {...seriesForm.register('discountPrice')}
            />
          </div>
          <Checkbox
            label="Publish Series (visible to students)"
            {...seriesForm.register('isPublished')}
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

      {seriesToDelete && (
        <ConfirmDialog
          open={Boolean(seriesToDelete)}
          onClose={() => setSeriesToDelete(null)}
          onConfirm={() => deleteSeriesMutation.mutate(seriesToDelete.seriesId)}
          title="Delete Exam Series"
          confirmLabel="Delete Series"
          isLoading={deleteSeriesMutation.isPending}
          message={`Permanently delete exam series "${seriesToDelete.title}" (${seriesToDelete.seriesId})? Individual exams inside it will not be deleted.`}
        />
      )}
    </div>
  );
}
