import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Coins,
  Edit3,
  Lock,
  Play,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, isStaffRole, sanitizeHtml } from '@/lib/utils';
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

export function ExamDetailPage() {
  const { examId = '' } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const staff = isStaffRole(user?.role);
  const isStudent = user?.role === UserRole.Student;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [buyConfirmOpen, setBuyConfirmOpen] = useState(false);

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

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
    enabled: isStudent,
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

  const buyExamMutation = useMutation({
    mutationFn: () => enrollmentApi.buyExam(examId),
    onSuccess: (res) => {
      toast.success('Exam unlocked!', res.message);
      setBuyConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.access(examId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.myPurchases });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) });
    },
    onError: (err) => toast.error('Purchase failed', extractApiError(err).message),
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
  const effectivePrice =
    (exam.discountPrice ?? 0) > 0 && (exam.discountPrice ?? 0) < (exam.price ?? 0)
      ? exam.discountPrice!
      : (exam.price ?? 0);
  const hasExamAccess =
    !isStudent || effectivePrice <= 0 || Boolean(examAccessQuery.data?.hasAccess);
  const walletBalance = walletQuery.data?.balance ?? 0;

  const studentExamAttempts = (myAttemptsQuery.data ?? []).filter((a) => a.examId === exam.examId);
  const activeAttempt = studentExamAttempts.find((a) => a.status === AttemptStatus.InProgress);
  const totalQuestions =
    exam.questionCount ??
    (exam.questionIds?.length ?? 0) +
      (exam.sections ?? []).reduce((sum, s) => sum + (s.questionCount ?? s.questionIds?.length ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Exams', to: '/exams' }, { label: exam.examId }]}
        title={exam.title}
        description={exam.description || 'Exam configuration and delivery portal'}
        actions={
          <>
            {isStudent &&
              (hasExamAccess ? (
                <Button
                  onClick={() =>
                    activeAttempt
                      ? navigate(`/exam-attempt/${activeAttempt.id}`)
                      : startAttemptMutation.mutate()
                  }
                  isLoading={startAttemptMutation.isPending}
                  leftIcon={<Play className="h-4 w-4" />}
                >
                  {activeAttempt ? 'Resume Attempt' : 'Start Exam'}
                </Button>
              ) : (
                <Button
                  onClick={() => setBuyConfirmOpen(true)}
                  leftIcon={<Coins className="h-4 w-4" />}
                >
                  Unlock Exam ({formatCoins(effectivePrice)})
                </Button>
              ))}
            {staff && (
              <>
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
              <div className="flex justify-between">
                <span className="text-slate-500">Exam ID</span>
                <span className="font-mono font-semibold">{exam.examId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <Badge variant={exam.status === ExamStatus.Active ? 'success' : 'primary'}>
                  {ExamStatus[exam.status]}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Type</span>
                <span className="font-medium">{ExamType[exam.type]}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Exam Fee</span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Coins className="h-3.5 w-3.5 text-amber-500" />
                  {formatCoins(effectivePrice)}
                  {effectivePrice > 0 && effectivePrice < (exam.price ?? 0) && (
                    <span className="text-xs font-normal text-slate-400 line-through">
                      {exam.price}
                    </span>
                  )}
                </span>
              </div>
              {isStudent && effectivePrice > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Access Status</span>
                  {hasExamAccess ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Purchased
                    </Badge>
                  ) : (
                    <Badge variant="warning">
                      <Lock className="h-3 w-3" />
                      Locked ({formatCoins(effectivePrice)})
                    </Badge>
                  )}
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Negative Marking</span>
                <span className="font-medium">
                  {exam.grading.enableNegativeMarking
                    ? `${exam.grading.negativeMarkingPercentage * 100}%`
                    : 'Disabled'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tab Switch Alerts</span>
                <span className="font-medium">
                  {exam.settings.preventTabSwitch ? 'Enabled' : 'Off'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Version</span>
                <span className="font-mono">{exam.version}</span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={buyConfirmOpen}
        onClose={() => setBuyConfirmOpen(false)}
        onConfirm={() => buyExamMutation.mutate()}
        variant="primary"
        title="Unlock Paid Exam"
        confirmLabel={`Pay ${formatCoins(effectivePrice)}`}
        isLoading={buyExamMutation.isPending}
        message={
          walletBalance < effectivePrice
            ? `Unlocking "${exam.title}" costs ${formatCoins(effectivePrice)}, and your current balance is ${walletBalance} Coins. Earn +100 coins per verified friend referral from your Wallet page!`
            : `Unlock "${exam.title}" permanently for ${formatCoins(effectivePrice)} from your wallet (${walletBalance} Coins available · ${walletBalance - effectivePrice} Coins remaining).`
        }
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
