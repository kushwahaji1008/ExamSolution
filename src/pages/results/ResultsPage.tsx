import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Search,
  Trophy,
  Users,
} from 'lucide-react';
import { resultsApi } from '@/api/results.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { downloadBlob, extractApiError, formatDate, isStaffRole } from '@/lib/utils';
import {
  ResultStatus,
  type Certificate,
  type ExamResult,
  type StaffExamResultSummary,
  type StaffExamStudentSubmission,
} from '@/types/result.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { ExamAnswerKeyModal } from '@/components/exams/ExamAnswerKeyModal';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

const statusMeta: Record<ResultStatus, { label: string; variant: 'neutral' | 'warning' | 'info' | 'primary' | 'success' }> = {
  [ResultStatus.PendingCalculation]: { label: 'Pending', variant: 'neutral' },
  [ResultStatus.AwaitingManualGrading]: { label: 'Needs Grading', variant: 'warning' },
  [ResultStatus.Calculated]: { label: 'Evaluated', variant: 'info' },
  [ResultStatus.Finalized]: { label: 'Finalized', variant: 'primary' },
  [ResultStatus.Published]: { label: 'Published', variant: 'success' },
};

function renderSubmissionStatusBadge(sub: StaffExamStudentSubmission) {
  if (sub.isAwaitingAnswerKey) {
    return <Badge variant="warning">Awaiting Key</Badge>;
  }
  if (sub.resultStatus !== null && sub.resultStatus !== undefined) {
    const meta = statusMeta[sub.resultStatus] ?? statusMeta[ResultStatus.PendingCalculation];
    return <Badge variant={meta.variant}>{meta.label}</Badge>;
  }
  if (sub.attemptStatus === 'InProgress' || sub.attemptStatus === 'NotStarted' || sub.attemptStatus === 'Paused') {
    return <Badge variant="info">{sub.attemptStatus}</Badge>;
  }
  return <Badge variant="neutral">{sub.attemptStatus || 'Pending'}</Badge>;
}

export function ResultsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [tab, setTab] = useState(staff ? 'exams' : 'results');
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [answerKeyTarget, setAnswerKeyTarget] = useState<{ examId: string; title: string } | null>(null);

  const [examSearch, setExamSearch] = useState('');
  const [submissionSearch, setSubmissionSearch] = useState('');
  const [submissionFilter, setSubmissionFilter] = useState('ALL');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const staffExamsQuery = useQuery({
    queryKey: ['results', 'staff-exams-summary'],
    queryFn: () => resultsApi.getStaffExamsSummary(),
    enabled: staff,
  });

  const examSubmissionsQuery = useQuery({
    queryKey: ['results', 'exam-submissions', selectedExamId ?? ''],
    queryFn: () => resultsApi.getExamSubmissions(selectedExamId!),
    enabled: staff && Boolean(selectedExamId),
  });

  const resultsQuery = useQuery({
    queryKey: staff ? queryKeys.results.all : queryKeys.results.userResults(user?.userId ?? ''),
    queryFn: () => (staff ? resultsApi.getAll() : resultsApi.getUserResults(user!.userId)),
    enabled: Boolean(user?.userId) && (!staff || tab === 'results'),
  });

  const certsQuery = useQuery({
    queryKey: staff ? queryKeys.results.allCertificates : queryKeys.results.userCertificates(user?.userId ?? ''),
    queryFn: () => (staff ? resultsApi.getAllCertificates() : resultsApi.getUserCertificates(user!.userId)),
    enabled: Boolean(user?.userId) && tab === 'certificates',
  });

  const invalidateAllResultViews = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.results.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.results.allCertificates });
    queryClient.invalidateQueries({ queryKey: ['results', 'staff-exams-summary'] });
    if (selectedExamId) {
      queryClient.invalidateQueries({ queryKey: ['results', 'exam-submissions', selectedExamId] });
    }
  };

  const bulkPublishMutation = useMutation({
    mutationFn: (ids: string[]) => resultsApi.bulkPublish(ids),
    onSuccess: (_d, ids) => {
      toast.success('Results published', `${ids.length} result(s) published to students.`);
      setSelectedIds([]);
      invalidateAllResultViews();
    },
    onError: (err) => toast.error('Publish failed', extractApiError(err).message),
  });

  const publishSingleMutation = useMutation({
    mutationFn: (resultId: string) => resultsApi.publish(resultId),
    onSuccess: () => {
      toast.success('Result published', 'Student can now view their score and rank.');
      invalidateAllResultViews();
    },
    onError: (err) => toast.error('Publish failed', extractApiError(err).message),
  });

  const exportCsvMutation = useMutation({
    mutationFn: (examId?: string) => resultsApi.exportCsv(examId ? { examId } : undefined),
    onSuccess: (blob, examId) => {
      downloadBlob(blob, examId ? `results-${examId}.csv` : 'exam-results-export.csv');
      toast.success('CSV exported', 'Results spreadsheet downloaded.');
    },
    onError: (err) => toast.error('Export failed', extractApiError(err).message),
  });

  const generateCertMutation = useMutation({
    mutationFn: (resultId: string) => resultsApi.generateCertificate(resultId),
    onSuccess: () => {
      toast.success('Certificate generated', 'Digital completion certificate issued.');
      invalidateAllResultViews();
    },
    onError: (err) => toast.error('Generation failed', extractApiError(err).message),
  });

  const handleDownloadCertificate = async (certId: string, verificationCode?: string | null) => {
    try {
      const blob = await resultsApi.downloadCertificate(certId);
      downloadBlob(blob, `certificate-${verificationCode || certId}.pdf`);
    } catch (err) {
      toast.error('Download failed', extractApiError(err).message);
    }
  };

  const filteredExams = useMemo(() => {
    const items = staffExamsQuery.data ?? [];
    const q = examSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (ex) =>
        ex.title.toLowerCase().includes(q) ||
        ex.examId.toLowerCase().includes(q) ||
        ex.courseId.toLowerCase().includes(q),
    );
  }, [staffExamsQuery.data, examSearch]);

  const filteredSubmissions = useMemo(() => {
    const items = examSubmissionsQuery.data?.submissions ?? [];
    const q = submissionSearch.trim().toLowerCase();
    return items.filter((sub) => {
      const matchQuery =
        !q ||
        sub.studentName.toLowerCase().includes(q) ||
        sub.studentEmail.toLowerCase().includes(q) ||
        sub.userId.toLowerCase().includes(q) ||
        sub.attemptId.toLowerCase().includes(q);
      if (!matchQuery) return false;

      if (submissionFilter === 'ALL') return true;
      if (submissionFilter === 'PUBLISHED') return sub.resultStatus === ResultStatus.Published;
      if (submissionFilter === 'EVALUATED') {
        return (
          sub.resultStatus === ResultStatus.Calculated ||
          sub.resultStatus === ResultStatus.Finalized ||
          sub.resultStatus === ResultStatus.Published
        );
      }
      if (submissionFilter === 'AWAITING') {
        return (
          sub.isAwaitingAnswerKey ||
          sub.resultStatus === ResultStatus.PendingCalculation ||
          sub.resultStatus === ResultStatus.AwaitingManualGrading
        );
      }
      if (submissionFilter === 'IN_PROGRESS') {
        return sub.attemptStatus === 'InProgress' || sub.attemptStatus === 'Paused' || sub.attemptStatus === 'NotStarted';
      }
      return true;
    });
  }, [examSubmissionsQuery.data?.submissions, submissionSearch, submissionFilter]);

  const unpublishedEvaluatedIds = useMemo(() => {
    return (examSubmissionsQuery.data?.submissions ?? [])
      .filter(
        (s) =>
          s.resultId &&
          !s.isAwaitingAnswerKey &&
          s.resultStatus !== ResultStatus.Published &&
          s.resultStatus !== ResultStatus.PendingCalculation,
      )
      .map((s) => s.resultId!);
  }, [examSubmissionsQuery.data?.submissions]);

  const filteredResults = useMemo(() => {
    return (resultsQuery.data ?? []).filter((r) => {
      const matchesStatus = statusFilter === 'ALL' || String(r.status) === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        r.examId.toLowerCase().includes(q) ||
        r.userId.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [resultsQuery.data, search, statusFilter]);

  const submissionColumns: TableColumn<StaffExamStudentSubmission>[] = [
    {
      key: 'rank',
      header: 'Rank',
      render: (s) =>
        s.rank ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
            #{s.rank}
          </span>
        ) : (
          <span className="text-xs text-slate-400">--</span>
        ),
    },
    {
      key: 'student',
      header: 'Student',
      render: (s) => (
        <div className="min-w-0">
          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{s.studentName}</p>
          <p className="text-xs text-slate-500 truncate">{s.studentEmail || s.userId}</p>
        </div>
      ),
    },
    {
      key: 'attempt',
      header: 'Attempt',
      render: (s) => (
        <div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {s.attemptStatus} ({s.answeredCount}/{s.totalQuestions})
          </p>
          <p className="text-xs text-slate-500">
            {s.attemptSubmittedAt ? formatDate(s.attemptSubmittedAt, true) : `Started ${formatDate(s.attemptStartedAt, true)}`}
          </p>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      render: (s) =>
        s.totalScore !== null && s.totalScore !== undefined && !s.isAwaitingAnswerKey ? (
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {s.totalScore.toFixed(1)} / {(s.maxScore ?? 0).toFixed(1)}
            </span>
            <p className="text-xs text-slate-500">{(s.percentage ?? 0).toFixed(1)}%</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Pending eval</span>
        ),
    },
    {
      key: 'outcome',
      header: 'Result',
      render: (s) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {renderSubmissionStatusBadge(s)}
          {s.isPassed !== null && s.isPassed !== undefined && !s.isAwaitingAnswerKey && (
            <Badge variant={s.isPassed ? 'success' : 'danger'}>{s.isPassed ? 'Passed' : 'Failed'}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (s) => (
        <div className="flex justify-end gap-1.5">
          {s.resultId &&
            !s.isAwaitingAnswerKey &&
            s.resultStatus !== ResultStatus.Published &&
            s.resultStatus !== ResultStatus.PendingCalculation && (
              <Button
                size="xs"
                variant="outline"
                isLoading={publishSingleMutation.isPending}
                onClick={() => publishSingleMutation.mutate(s.resultId!)}
              >
                Publish
              </Button>
            )}
          {s.resultId &&
            !s.isAwaitingAnswerKey &&
            (s.resultStatus === ResultStatus.Calculated ||
              s.resultStatus === ResultStatus.Finalized ||
              s.resultStatus === ResultStatus.Published) &&
            !s.certificateId && (
              <Button
                size="xs"
                variant="outline"
                isLoading={generateCertMutation.isPending}
                onClick={() => generateCertMutation.mutate(s.resultId!)}
              >
                Issue Cert
              </Button>
            )}
          {s.certificateId && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => handleDownloadCertificate(s.certificateId!, s.certificateVerificationCode)}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Cert
            </Button>
          )}
          {s.resultId && (
            <Link to={`/results/${s.resultId}`}>
              <Button size="xs" variant="secondary" rightIcon={<ExternalLink className="h-3 w-3" />}>
                Review
              </Button>
            </Link>
          )}
        </div>
      ),
    },
  ];

  const resultColumns: TableColumn<ExamResult>[] = [
    ...(staff
      ? [
          {
            key: 'select',
            header: '',
            className: 'w-10',
            render: (r: ExamResult) => (
              <input
                type="checkbox"
                checked={selectedIds.includes(r.id)}
                disabled={r.status === ResultStatus.Published}
                onChange={(e) =>
                  setSelectedIds((prev) =>
                    e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                  )
                }
              />
            ),
          },
        ]
      : []),
    {
      key: 'exam',
      header: 'Exam & Candidate',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">{r.examId}</p>
          <p className="text-xs text-slate-500">
            Student: {r.userId} | Attempt: {r.attemptId.slice(0, 8)}...
          </p>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      render: (r) =>
        r.isAwaitingAnswerKey ? (
          <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Answer key pending</span>
        ) : (
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {r.totalScore.toFixed(1)} / {r.maxScore.toFixed(1)}
            </span>
            <p className="text-xs text-slate-500">{r.percentage.toFixed(1)}%</p>
          </div>
        ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) =>
        r.isAwaitingAnswerKey ? (
          <Badge variant="warning">Pending Answer Key</Badge>
        ) : (
          <Badge variant={r.isPassed ? 'success' : 'danger'}>
            {r.isPassed ? 'Passed' : 'Failed'}
          </Badge>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const meta = statusMeta[r.status] ?? statusMeta[ResultStatus.PendingCalculation];
        return <Badge variant={meta.variant}>{meta.label}</Badge>;
      },
    },
    {
      key: 'date',
      header: 'Evaluated',
      render: (r) => <span className="text-xs text-slate-500">{formatDate(r.calculatedAt, true)}</span>,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          {staff && (r.status === ResultStatus.Calculated || r.status === ResultStatus.Finalized || r.status === ResultStatus.Published) && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => generateCertMutation.mutate(r.id)}
              isLoading={generateCertMutation.isPending}
            >
              Issue Cert
            </Button>
          )}
          <Link to={`/results/${r.id}`}>
            <Button size="xs" variant="secondary" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
              Breakdown
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  const certColumns: TableColumn<Certificate>[] = [
    {
      key: 'code',
      header: 'Verification Code',
      render: (c) => <Badge variant="primary" className="font-mono">{c.verificationCode}</Badge>,
    },
    {
      key: 'exam',
      header: 'Exam',
      render: (c) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">{c.examId}</p>
          <p className="text-xs text-slate-500">User: {c.userId}</p>
        </div>
      ),
    },
    {
      key: 'issued',
      header: 'Issued Date',
      render: (c) => <span className="text-xs text-slate-500">{formatDate(c.issuedAt)}</span>,
    },
    {
      key: 'download',
      header: '',
      className: 'text-right',
      render: (c) => (
        <Button
          size="xs"
          variant="outline"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          onClick={() => handleDownloadCertificate(c.id, c.verificationCode)}
        >
          Download PDF
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={staff ? 'Results & Evaluations' : 'Results & Certificates'}
        description={
          staff
            ? 'Browse your exams, inspect student attempts, evaluate with answer keys, and issue certificates.'
            : 'Track your exam performance, score breakdowns, and earned certificates.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!staff && (
              <Link to="/ranks">
                <Button size="sm" variant="outline" leftIcon={<Trophy className="h-4 w-4" />}>
                  View Ranks
                </Button>
              </Link>
            )}
            {staff && tab === 'results' && selectedIds.length > 0 && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => bulkPublishMutation.mutate(selectedIds)}
                isLoading={bulkPublishMutation.isPending}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Publish Selected ({selectedIds.length})
              </Button>
            )}
            {staff && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => exportCsvMutation.mutate(selectedExamId ?? undefined)}
                isLoading={exportCsvMutation.isPending}
                leftIcon={<FileSpreadsheet className="h-4 w-4" />}
              >
                <span className="hidden sm:inline">Export CSV</span>
                <span className="sm:hidden">CSV</span>
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={(nextTab) => {
          setTab(nextTab);
          if (nextTab !== 'exams') {
            setSelectedExamId(null);
          }
        }}
        tabs={[
          ...(staff ? [{ id: 'exams', label: 'Exams', count: staffExamsQuery.data?.length }] : []),
          { id: 'results', label: staff ? 'All Submissions' : 'My Results', count: resultsQuery.data?.length },
          { id: 'certificates', label: 'Certificates', count: certsQuery.data?.length },
        ]}
        className="mb-4 sm:mb-6"
      />

      {staff && tab === 'exams' && !selectedExamId && (
        <>
          <Card className="mb-4 p-3 sm:p-4">
            <Input
              placeholder="Search exams by title, exam ID, or course ID..."
              value={examSearch}
              onChange={(e) => setExamSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </Card>

          {staffExamsQuery.isLoading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : staffExamsQuery.isError ? (
            <ErrorBanner error={staffExamsQuery.error} />
          ) : filteredExams.length === 0 ? (
            <EmptyState
              icon={<Trophy className="h-7 w-7" />}
              title="No exams found"
              description={examSearch ? 'No exams match your search.' : 'Exams you manage will appear here once created.'}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
              {filteredExams.map((ex: StaffExamResultSummary) => (
                <button
                  key={ex.examId}
                  type="button"
                  onClick={() => {
                    setSelectedExamId(ex.examId);
                    setSubmissionSearch('');
                    setSubmissionFilter('ALL');
                  }}
                  className="group cursor-pointer text-left rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 transition hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-20 sm:w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 aspect-video bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                      <ThumbnailImage src={ex.thumbnailUrl} alt={ex.title} kind="exam" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                              {ex.examId}
                            </span>
                            <Badge variant={ex.hasAnswerKey ? 'success' : 'warning'}>
                              {ex.hasAnswerKey ? 'Key Ready' : 'No Key'}
                            </Badge>
                          </div>
                          <h3 className="mt-1 font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 line-clamp-1">
                            {ex.title}
                          </h3>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                          <Users className="h-3.5 w-3.5 text-indigo-500" />
                          {ex.totalAttempts} attempted
                        </span>
                        <span>{ex.evaluatedCount} evaluated</span>
                        <span>{ex.publishedCount} published</span>
                        {ex.evaluatedCount > 0 && (
                          <span className="hidden sm:inline">Avg {ex.averagePercentage.toFixed(0)}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {staff && tab === 'exams' && selectedExamId && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setSelectedExamId(null)}
            >
              All Exams
            </Button>
            {examSubmissionsQuery.data?.exam && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<KeyRound className="h-4 w-4" />}
                  onClick={() =>
                    setAnswerKeyTarget({
                      examId: examSubmissionsQuery.data!.exam.examId,
                      title: examSubmissionsQuery.data!.exam.title,
                    })
                  }
                >
                  Answer Key
                </Button>
                {unpublishedEvaluatedIds.length > 0 && (
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    isLoading={bulkPublishMutation.isPending}
                    onClick={() => bulkPublishMutation.mutate(unpublishedEvaluatedIds)}
                  >
                    Publish All ({unpublishedEvaluatedIds.length})
                  </Button>
                )}
              </div>
            )}
          </div>

          {examSubmissionsQuery.isLoading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : examSubmissionsQuery.isError ? (
            <ErrorBanner error={examSubmissionsQuery.error} />
          ) : examSubmissionsQuery.data && (
            <>
              <Card className="p-3.5 sm:p-4 border-indigo-200/70 bg-indigo-50/40 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary" className="font-mono">{examSubmissionsQuery.data.exam.examId}</Badge>
                      <Badge variant={examSubmissionsQuery.data.exam.hasAnswerKey ? 'success' : 'warning'}>
                        {examSubmissionsQuery.data.exam.hasAnswerKey
                          ? `Answer Key (${examSubmissionsQuery.data.exam.answerKeyCount}/${examSubmissionsQuery.data.exam.totalQuestions})`
                          : 'Answer Key Not Uploaded'}
                      </Badge>
                    </div>
                    <h2 className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                      {examSubmissionsQuery.data.exam.title}
                    </h2>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
                    <div className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-center sm:px-3 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400">
                        {examSubmissionsQuery.data.exam.totalAttempts}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-slate-500">Attempted</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-center sm:px-3 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {examSubmissionsQuery.data.exam.evaluatedCount}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-slate-500">Evaluated</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-center sm:px-3 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                        {examSubmissionsQuery.data.exam.publishedCount}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-slate-500">Published</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="p-3 sm:p-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Input
                      placeholder="Search students by name, email, or ID..."
                      value={submissionSearch}
                      onChange={(e) => setSubmissionSearch(e.target.value)}
                      leftIcon={<Search className="h-4 w-4" />}
                    />
                  </div>
                  <Select
                    value={submissionFilter}
                    onChange={(e) => setSubmissionFilter(e.target.value)}
                    options={[
                      { value: 'ALL', label: `All Students (${examSubmissionsQuery.data.submissions.length})` },
                      { value: 'EVALUATED', label: 'Evaluated' },
                      { value: 'PUBLISHED', label: 'Published' },
                      { value: 'AWAITING', label: 'Awaiting Key / Grading' },
                      { value: 'IN_PROGRESS', label: 'In Progress' },
                    ]}
                  />
                </div>
              </Card>

              {filteredSubmissions.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-7 w-7" />}
                  title="No student attempts found"
                  description={
                    examSubmissionsQuery.data.exam.totalAttempts === 0
                      ? 'No student has started or submitted this exam yet.'
                      : 'No student attempts match the current filter.'
                  }
                />
              ) : (
                <>
                  {/* Mobile minimal cards */}
                  <div className="space-y-2.5 md:hidden">
                    {filteredSubmissions.map((s) => (
                      <div
                        key={s.attemptId}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {s.studentName}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{s.studentEmail || s.userId}</p>
                          </div>
                          {s.rank ? <Badge variant="warning">#{s.rank}</Badge> : renderSubmissionStatusBadge(s)}
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {s.answeredCount}/{s.totalQuestions} answered • {s.attemptStatus}
                          </span>
                          {s.totalScore !== null && s.totalScore !== undefined && !s.isAwaitingAnswerKey && (
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {s.totalScore.toFixed(1)}/{(s.maxScore ?? 0).toFixed(1)} ({(s.percentage ?? 0).toFixed(0)}%)
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                          <div className="flex flex-wrap gap-1.5">
                            {renderSubmissionStatusBadge(s)}
                            {s.isPassed !== null && s.isPassed !== undefined && !s.isAwaitingAnswerKey && (
                              <Badge variant={s.isPassed ? 'success' : 'danger'}>
                                {s.isPassed ? 'Passed' : 'Failed'}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {s.resultId &&
                              !s.isAwaitingAnswerKey &&
                              s.resultStatus !== ResultStatus.Published &&
                              s.resultStatus !== ResultStatus.PendingCalculation && (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  isLoading={publishSingleMutation.isPending}
                                  onClick={() => publishSingleMutation.mutate(s.resultId!)}
                                >
                                  Publish
                                </Button>
                              )}
                            {s.certificateId && (
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => handleDownloadCertificate(s.certificateId!, s.certificateVerificationCode)}
                                leftIcon={<Download className="h-3.5 w-3.5" />}
                              >
                                Cert
                              </Button>
                            )}
                            {s.resultId && (
                              <Link to={`/results/${s.resultId}`}>
                                <Button size="xs" variant="secondary">
                                  Review
                                </Button>
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop/tablet table */}
                  <div className="hidden md:block">
                    <DataTable
                      columns={submissionColumns}
                      data={filteredSubmissions}
                      rowKey={(s) => s.attemptId}
                      emptyState={
                        <EmptyState
                          icon={<Users className="h-7 w-7" />}
                          title="No student attempts"
                          description="Student attempts will appear here once started."
                        />
                      }
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'results' && (
        <>
          <Card className="mb-4 p-3 sm:p-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input
                  placeholder="Search by Exam ID, Student ID, or Result ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All Statuses' },
                  { value: String(ResultStatus.PendingCalculation), label: 'Pending / Awaiting Key' },
                  { value: String(ResultStatus.AwaitingManualGrading), label: 'Needs Manual Grading' },
                  { value: String(ResultStatus.Calculated), label: 'Evaluated' },
                  { value: String(ResultStatus.Finalized), label: 'Finalized' },
                  { value: String(ResultStatus.Published), label: 'Published' },
                ]}
              />
            </div>
          </Card>

          {resultsQuery.isLoading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : resultsQuery.isError ? (
            <ErrorBanner error={resultsQuery.error} />
          ) : filteredResults.length === 0 ? (
            <EmptyState
              icon={<Trophy className="h-7 w-7" />}
              title="No results found"
              description="Exam results will appear here once submitted and evaluated."
            />
          ) : (
            <>
              <div className="space-y-2.5 md:hidden">
                {filteredResults.map((r) => {
                  const meta = statusMeta[r.status] ?? statusMeta[ResultStatus.PendingCalculation];
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            {r.examId}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatDate(r.calculatedAt, true)}
                          </p>
                        </div>
                        <Badge variant={r.isAwaitingAnswerKey ? 'warning' : meta.variant}>
                          {r.isAwaitingAnswerKey ? 'Pending Key' : meta.label}
                        </Badge>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        {r.isAwaitingAnswerKey ? (
                          <span className="text-xs text-amber-700 dark:text-amber-300">Answer key pending</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {r.totalScore.toFixed(1)}/{r.maxScore.toFixed(1)} ({r.percentage.toFixed(0)}%)
                            </span>
                            <Badge variant={r.isPassed ? 'success' : 'danger'}>
                              {r.isPassed ? 'Passed' : 'Failed'}
                            </Badge>
                          </div>
                        )}
                        <Link to={`/results/${r.id}`}>
                          <Button size="xs" variant="secondary">
                            Details
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block">
                <DataTable
                  columns={resultColumns}
                  data={filteredResults}
                  rowKey={(r) => r.id}
                  emptyState={
                    <EmptyState
                      icon={<Trophy className="h-7 w-7" />}
                      title="No results found"
                      description="Exam results will appear here once submitted and evaluated."
                    />
                  }
                />
              </div>
            </>
          )}
        </>
      )}

      {tab === 'certificates' && (
        certsQuery.isLoading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : certsQuery.isError ? (
          <ErrorBanner error={certsQuery.error} />
        ) : (certsQuery.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Award className="h-7 w-7" />}
            title="No certificates issued yet"
            description="Passed exams eligible for certificates will show up here once generated."
          />
        ) : (
          <>
            <div className="space-y-2.5 md:hidden">
              {(certsQuery.data ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <Badge variant="primary" className="font-mono">{c.verificationCode}</Badge>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {c.examId}
                    </p>
                    <p className="text-xs text-slate-500">Issued {formatDate(c.issuedAt)}</p>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => handleDownloadCertificate(c.id, c.verificationCode)}
                  >
                    PDF
                  </Button>
                </div>
              ))}
            </div>

            <div className="hidden md:block">
              <DataTable
                columns={certColumns}
                data={certsQuery.data ?? []}
                rowKey={(c) => c.id}
                emptyState={
                  <EmptyState
                    icon={<Award className="h-7 w-7" />}
                    title="No certificates issued yet"
                    description="Passed exams eligible for certificates will show up here once generated."
                  />
                }
              />
            </div>
          </>
        )
      )}

      {answerKeyTarget && (
        <ExamAnswerKeyModal
          open={Boolean(answerKeyTarget)}
          onClose={() => {
            setAnswerKeyTarget(null);
            invalidateAllResultViews();
          }}
          examId={answerKeyTarget.examId}
          examTitle={answerKeyTarget.title}
        />
      )}
    </div>
  );
}
