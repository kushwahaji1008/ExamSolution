import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Edit3,
  KeyRound,
  Layers,
  Lock,
  Play,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, isStaffRole, sanitizeHtml } from '@/lib/utils';
import { getExamScheduleState } from '@/lib/examDisplayIds';
import { AttemptStatus, ExamStatus, ExamType } from '@/types/exam.types';
import { UserRole } from '@/types/auth.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { ExamAnswerKeyModal } from '@/components/exams/ExamAnswerKeyModal';

export function ExamDetailPage() {
  const { examId = '' } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const staff = isStaffRole(user?.role);
  const isStudent = user?.role === UserRole.Student;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [answerKeyModalOpen, setAnswerKeyModalOpen] = useState(false);

  const examQuery = useQuery({
    queryKey: queryKeys.exams.detail(examId),
    queryFn: () => examsApi.getById(examId),
    enabled: Boolean(examId),
  });

  const examAccessQuery = useQuery({
    queryKey: queryKeys.exams.access(examId),
    queryFn: () => enrollmentApi.checkExamAccess(examId),
    enabled: Boolean(examId) && isStudent,
  });

  const examAttemptsQuery = useQuery({
    queryKey: queryKeys.exams.attempts(examId),
    queryFn: () => attemptsApi.getExamAttempts(examId),
    enabled: Boolean(examId) && staff,
  });

  const myAttemptsQuery = useQuery({
    queryKey: queryKeys.exams.userAttempts(user?.userId ?? ''),
    queryFn: () => attemptsApi.getUserAttempts(user!.userId),
    enabled: Boolean(user?.userId) && isStudent,
  });

  const startAttemptMutation = useMutation({
    mutationFn: () => attemptsApi.startAttempt(examId),
    onSuccess: (res) => {
      toast.success('Exam session ready', res.message);
      navigate(`/exam-attempt/${res.attempt.id}`);
    },
    onError: (err) => toast.error('Could not start exam', extractApiError(err).message),
  });

  const completeExamMutation = useMutation({
    mutationFn: () => examsApi.complete(examId),
    onSuccess: (res) => {
      toast.success('Exam completed', res.message);
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.all });
    },
    onError: (err) => toast.error('Action failed', extractApiError(err).message),
  });

  const activateExamMutation = useMutation({
    mutationFn: async () => {
      if (!examQuery.data) return;
      await examsApi.update(examId, { ...examQuery.data, status: ExamStatus.Active });
    },
    onSuccess: () => {
      toast.success('Exam activated', 'Students can now start this exam.');
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) });
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error('Activation failed', extractApiError(err).message),
  });

  const forceSubmitMutation = useMutation({
    mutationFn: (attemptId: string) => attemptsApi.forceSubmitAttempt(attemptId),
    onSuccess: () => {
      toast.success('Attempt force-submitted');
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.attempts(examId) });
    },
    onError: (err) => toast.error('Force submit failed', extractApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => examsApi.delete(examId),
    onSuccess: () => {
      toast.success('Exam deleted');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      navigate('/exams');
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  if (examQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (examQuery.isError || !examQuery.data) {
    return <ErrorBanner error={examQuery.error} onRetry={() => examQuery.refetch()} />;
  }

  const exam = examQuery.data;
  const accessDetail = examAccessQuery.data;
  const hasExamAccess = !isStudent || (accessDetail ? accessDetail.hasAccess : true);

  const studentExamAttempts = (myAttemptsQuery.data ?? []).filter((a) => a.examId === exam.examId);
  const activeAttempt = studentExamAttempts.find((a) => a.status === AttemptStatus.InProgress);
  const hasCompletedAttempt = studentExamAttempts.some((a) => a.status !== AttemptStatus.InProgress);
  const linkedSeries = accessDetail?.containingSeries ?? [];
  const isLinkedToCourseOrSeries = Boolean(exam.courseId) || linkedSeries.length > 0;
  const schedule = getExamScheduleState(exam.scheduledStartTime, exam.scheduledEndTime);
  const totalQuestions =
    exam.questionCount ??
    (exam.questionIds?.length ?? 0) +
      (exam.sections ?? []).reduce((sum, s) => sum + (s.questionCount ?? s.questionIds?.length ?? 0), 0);

  if (isStudent && !examAccessQuery.isLoading && accessDetail && !isLinkedToCourseOrSeries) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: 'Exam Series', to: '/exams' }, { label: exam.examId }]}
          title={exam.title}
          description="Exams are accessed exclusively through their linked Course or Exam Series."
        />
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="Exam Not Linked to a Course or Exam Series"
          description="Standalone exams are hidden from direct access. Please open exams from an enrolled Course or Exam Series."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/exams">
                <Button leftIcon={<Layers className="h-4 w-4" />}>Browse Exam Series</Button>
              </Link>
              <Link to="/courses">
                <Button variant="outline">Browse Courses</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={
          linkedSeries[0]
            ? [{ label: 'Exam Series', to: '/exams' }, { label: linkedSeries[0].title, to: `/exams/series/${linkedSeries[0].seriesId}` }, { label: exam.examId }]
            : exam.courseId
              ? [{ label: 'Courses', to: '/courses' }, { label: exam.courseId, to: `/courses/${exam.courseId}` }, { label: exam.examId }]
              : [{ label: 'Exams', to: '/exams' }, { label: exam.examId }]
        }
        title={exam.title}
        description={exam.description || 'Exam configuration and delivery portal'}
        actions={
          <>
            {isStudent &&
              (activeAttempt ? (
                <Button
                  onClick={() => navigate(`/exam-attempt/${activeAttempt.id}`)}
                  leftIcon={<Play className="h-4 w-4" />}
                >
                  Resume Attempt
                </Button>
              ) : hasCompletedAttempt ? (
                <Link to="/results">
                  <Button variant="outline" leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                    Attempt Used · View Results
                  </Button>
                </Link>
              ) : hasExamAccess ? (
                schedule.isBeforeStart ? (
                  <Button
                    disabled
                    variant="outline"
                    className="max-w-full whitespace-normal text-left sm:whitespace-nowrap"
                    leftIcon={<Lock className="h-4 w-4 shrink-0" />}
                  >
                    Locked Until {exam.scheduledStartTime ? formatDate(exam.scheduledStartTime, true) : 'Start'}
                  </Button>
                ) : (
                  <Button
                    onClick={() => startAttemptMutation.mutate()}
                    isLoading={startAttemptMutation.isPending}
                    leftIcon={<Play className="h-4 w-4" />}
                  >
                    Start Exam (1 Attempt)
                  </Button>
                )
              ) : accessDetail?.courseId ? (
                <Link to={`/courses/${accessDetail.courseId}`}>
                  <Button leftIcon={<Lock className="h-4 w-4" />}>
                    Enroll in Course to Unlock
                  </Button>
                </Link>
              ) : linkedSeries[0] ? (
                <Link to={`/exams/series/${linkedSeries[0].seriesId}`} className="max-w-full">
                  <Button
                    className="max-w-full whitespace-normal text-left sm:whitespace-nowrap"
                    leftIcon={<Layers className="h-4 w-4 shrink-0" />}
                  >
                    Open Series to Enroll
                  </Button>
                </Link>
              ) : (
                <Link to="/exams">
                  <Button leftIcon={<Layers className="h-4 w-4" />}>
                    View Exam Series to Unlock
                  </Button>
                </Link>
              ))}
            {staff && (
              <>
                <Button
                  variant={exam.hasAnswerKey ? 'outline' : 'secondary'}
                  size="sm"
                  onClick={() => setAnswerKeyModalOpen(true)}
                  leftIcon={<KeyRound className="h-4 w-4" />}
                >
                  {exam.hasAnswerKey ? 'Answer Key & Evaluate' : 'Upload Answer Key'}
                </Button>
                {exam.status !== ExamStatus.Active && (
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => activateExamMutation.mutate()}
                    isLoading={activateExamMutation.isPending}
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  >
                    Set Active
                  </Button>
                )}
                {exam.status === ExamStatus.Active && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => completeExamMutation.mutate()}
                    isLoading={completeExamMutation.isPending}
                  >
                    Mark Completed
                  </Button>
                )}
                <Link to={`/exams/${exam.examId}/edit`}>
                  <Button variant="outline" size="sm" leftIcon={<Edit3 className="h-4 w-4" />}>
                    Edit Exam
                  </Button>
                </Link>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteOpen(true)}
                  leftIcon={<Trash2 className="h-4 w-4" />}
                >
                  Delete
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <ThumbnailImage src={exam.thumbnailUrl} alt={exam.title} kind="exam" />
          </div>

          {isStudent && schedule.isBeforeStart && exam.scheduledStartTime && (
            <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <Lock className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Exam Scheduled for Future Start</p>
                <p className="text-xs">
                  This exam will unlock automatically at <strong>{formatDate(exam.scheduledStartTime, true)}</strong>. It cannot be opened before the scheduled start time.
                </p>
              </div>
            </div>
          )}

          {isStudent && !schedule.isBeforeStart && schedule.isAfterEnd && exam.scheduledEndTime && (
            <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200">
              <Clock className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Scheduled Window Ended — Still Open for Attempt</p>
                <p className="text-xs">
                  The original schedule window ended on {formatDate(exam.scheduledEndTime, true)}, but you may still open and complete your single attempt.
                </p>
              </div>
            </div>
          )}

          {isStudent && !hasExamAccess && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="space-y-1">
                <p className="font-bold">Included in Course / Exam Series</p>
                <p className="text-xs">
                  {accessDetail?.courseId
                    ? `Enroll in course ${accessDetail.courseId} or unlock a containing Exam Series to take this exam.`
                    : 'Purchase an Exam Series containing this exam to unlock access.'}
                </p>
                {accessDetail?.containingSeries && accessDetail.containingSeries.length > 0 && (
                  <p className="text-xs font-medium">
                    Series: {accessDetail.containingSeries.map((s) => `${s.title} (${formatCoins(s.effectivePrice)})`).join(', ')}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {accessDetail?.courseId && (
                  <Link to={`/courses/${accessDetail.courseId}`}>
                    <Button size="sm">Open Linked Course</Button>
                  </Link>
                )}
                <Link to="/exams">
                  <Button size="sm" variant="outline">Browse Series</Button>
                </Link>
              </div>
            </div>
          )}

          <Card>
            <CardHeader title="Instructions & Overview" />
            <CardBody className="space-y-4">
              {exam.instructionsHtml ? (
                <div
                  className="prose prose-sm max-w-none text-slate-700 dark:text-slate-300"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(exam.instructionsHtml) }}
                />
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Read each question carefully. Your answers are saved as you progress, and the exam
                  {exam.settings.enableAutoSubmit
                    ? ' will auto-submit when the timer expires.'
                    : ' must be submitted manually before the timer ends.'}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-bold">
                    <Clock className="h-4 w-4 text-indigo-600" />
                    {exam.durationMinutes} min
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Questions</p>
                  <p className="mt-1 text-sm font-bold">{totalQuestions}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Passing Score</p>
                  <p className="mt-1 text-sm font-bold">
                    {exam.passingMarks} / {exam.totalMarks}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Proctoring</p>
                  <p className="mt-1 flex items-center gap-1 text-sm font-bold">
                    <Shield className="h-4 w-4 text-amber-600" />
                    {exam.settings.requireProctoring ? 'Required' : 'Standard'}
                  </p>
                </div>
              </div>
              {(exam.sections?.length ?? 0) > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Section-wise Marking Scheme
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {exam.sections.map((sec) => {
                      const mpq = sec.marksPerQuestion ?? exam.defaultMarksPerQuestion ?? 1;
                      const neg = sec.negativeMarksPerQuestion ?? exam.defaultNegativeMarksPerQuestion ?? 0;
                      const count = sec.questionCount ?? sec.questionIds?.length ?? 0;
                      return (
                        <div
                          key={sec.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">{sec.title}</p>
                            <p className="text-slate-500">{count} question(s)</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-emerald-700 dark:text-emerald-400">+{mpq} / Q</p>
                            <p className="text-[11px] text-rose-600 dark:text-rose-400">
                              {neg > 0 ? `-${neg} wrong` : 'No negative'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Attempts list */}
          <Card>
            <CardHeader
              title={staff ? 'Candidate Attempts' : 'My Attempts for This Exam'}
              action={<Users className="h-4 w-4 text-slate-400" />}
            />
            <CardBody>
              {(staff ? examAttemptsQuery.data ?? [] : studentExamAttempts).length === 0 ? (
                <EmptyState
                  title="No attempts recorded"
                  description={
                    isStudent
                      ? 'Click "Start Exam" above when you are ready to begin.'
                      : 'Student attempts will appear here once candidates begin this exam.'
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(staff ? examAttemptsQuery.data ?? [] : studentExamAttempts).map((att) => (
                    <div
                      key={att.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {att.studentName} ({att.studentId})
                        </p>
                        <p className="text-xs text-slate-500">
                          Started {formatDate(att.startedAt, true)} · {att.answeredQuestions} answered
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={att.status === AttemptStatus.InProgress ? 'primary' : 'success'}>
                          {AttemptStatus[att.status]}
                        </Badge>
                        {isStudent && att.status === AttemptStatus.InProgress && (
                          <Link to={`/exam-attempt/${att.id}`}>
                            <Button size="xs">Resume</Button>
                          </Link>
                        )}
                        {staff && att.status === AttemptStatus.InProgress && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => forceSubmitMutation.mutate(att.id)}
                          >
                            Force Submit
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Metadata Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader title="Metadata & Rules" />
            <CardBody className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Exam ID</span>
                <span className="font-mono font-semibold">{exam.examId}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Status</span>
                <Badge variant={exam.status === ExamStatus.Active ? 'success' : 'primary'}>
                  {ExamStatus[exam.status]}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Type</span>
                <span className="font-medium">{ExamType[exam.type]}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Attempts Policy</span>
                <Badge variant="neutral">Single Attempt Only</Badge>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Access Model</span>
                <span className="font-medium">
                  {exam.courseId ? `Course (${exam.courseId})` : 'Free / Exam Series'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Answer Key</span>
                <Badge variant={exam.hasAnswerKey ? 'success' : 'warning'}>
                  {exam.hasAnswerKey ? 'Uploaded' : 'Post-Exam Upload'}
                </Badge>
              </div>
              {isStudent && accessDetail && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">Access Status</span>
                  {hasExamAccess ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Unlocked
                    </Badge>
                  ) : (
                    <Badge variant="warning">
                      <Lock className="h-3 w-3" />
                      Enroll in Course / Series
                    </Badge>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Negative Marking</span>
                <span className="font-medium">
                  {exam.grading.enableNegativeMarking
                    ? `${exam.grading.negativeMarkingPercentage * 100}%`
                    : 'Disabled'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Tab Switch Alerts</span>
                <span className="font-medium">
                  {exam.settings.preventTabSwitch ? 'Enabled' : 'Off'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Version</span>
                <span className="font-mono">{exam.version}</span>
              </div>
              {exam.scheduledStartTime && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Starts</span>
                  <span className="text-right font-medium">{formatDate(exam.scheduledStartTime, true)}</span>
                </div>
              )}
              {exam.scheduledEndTime && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Schedule End</span>
                  <span className="text-right font-medium">{formatDate(exam.scheduledEndTime, true)}</span>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <ExamAnswerKeyModal
        open={answerKeyModalOpen}
        onClose={() => setAnswerKeyModalOpen(false)}
        examId={exam.examId}
        examTitle={exam.title}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Exam"
        confirmLabel="Delete Exam"
        isLoading={deleteMutation.isPending}
        message={`Permanently delete "${exam.title}"? Existing attempt logs may lose their exam reference.`}
      />
    </div>
  );
}
