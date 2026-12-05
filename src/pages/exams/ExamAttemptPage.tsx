import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Send,
  ShieldAlert,
  VideoOff,
} from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { examsApi } from '@/api/exams.api';
import { proctoringApi } from '@/api/proctoring.api';
import { useToast } from '@/context/ToastContext';
import { useSignalR } from '@/hooks/useSignalR';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCountdown } from '@/lib/utils';
import { formatOptionDisplayId, formatQuestionDisplayId } from '@/lib/examDisplayIds';
import { useExamAttemptStore } from '@/store/useExamAttemptStore';
import { AttemptStatus, type SaveResponseResult, type SubmitAnswerRequest } from '@/types/exam.types';
import { SnapshotType, ViolationSeverity, ViolationType, type AIAnalysis } from '@/types/proctoring.types';
import { QuestionType, type QuestionDto } from '@/types/question.types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Textarea';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { EmptyState } from '@/components/ui/EmptyState';

export function ExamAttemptPage() {
  const { attemptId = '' } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);

  const recovery = useExamAttemptStore((s) => s.sessions[attemptId]);
  const hydrateFromServer = useExamAttemptStore((s) => s.hydrateFromServer);
  const setClockSync = useExamAttemptStore((s) => s.setClockSync);
  const markVisited = useExamAttemptStore((s) => s.markVisited);
  const setFlagLocal = useExamAttemptStore((s) => s.setFlagLocal);
  const stageLocalAnswer = useExamAttemptStore((s) => s.stageLocalAnswer);
  const markQuestionSaved = useExamAttemptStore((s) => s.markQuestionSaved);
  const markQuestionSaveFailed = useExamAttemptStore((s) => s.markQuestionSaveFailed);
  const setSaveStatus = useExamAttemptStore((s) => s.setSaveStatus);
  const setSubmitting = useExamAttemptStore((s) => s.setSubmitting);
  const clearAttemptRecovery = useExamAttemptStore((s) => s.clearAttemptRecovery);

  const localAnswers = recovery?.answers ?? {};
  const flaggedMap = recovery?.flaggedMap ?? {};
  const visitedIds = useMemo(() => new Set(recovery?.visitedIds ?? []), [recovery?.visitedIds]);
  const saveStatus = recovery?.saveStatus ?? 'idle';
  const lastSavedAt = recovery?.lastSavedAt ?? null;
  const isSubmitting = recovery?.isSubmitting ?? false;

  // Proctoring states
  const [proctoringSessionId, setProctoringSessionId] = useState<string | null>(null);
  const [violationCount, setViolationCount] = useState(0);
  const [proctorAlert, setProctorAlert] = useState<string | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [lastAiAnalysis, setLastAiAnalysis] = useState<AIAnalysis | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoSubmittedRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const lastTabViolationAtRef = useRef(0);

  const attemptQuery = useQuery({
    queryKey: queryKeys.exams.attempt(attemptId),
    queryFn: () => attemptsApi.getById(attemptId),
    enabled: Boolean(attemptId),
  });

  const timerQuery = useQuery({
    queryKey: ['attempt-timer', attemptId],
    queryFn: () => attemptsApi.getTimer(attemptId),
    enabled: Boolean(attemptId) && attemptQuery.data?.status === AttemptStatus.InProgress,
    refetchInterval: 30000,
  });

  const examQuery = useQuery({
    queryKey: queryKeys.exams.detail(attemptQuery.data?.examId ?? ''),
    queryFn: () => examsApi.getById(attemptQuery.data!.examId),
    enabled: Boolean(attemptQuery.data?.examId),
  });

  const questionsQuery = useQuery({
    queryKey: ['attempt-questions', attemptId],
    queryFn: () => attemptsApi.getQuestions(attemptId),
    enabled: Boolean(attemptId),
  });

  const questions: QuestionDto[] = questionsQuery.data ?? [];
  const currentQuestion = questions[currentIdx];

  // Hydrate initial attempt answers, flags, and authoritative server clock
  useEffect(() => {
    if (!attemptId || !attemptQuery.data) return;
    hydrateFromServer(attemptId, attemptQuery.data, timerQuery.data);
  }, [attemptId, attemptQuery.data, timerQuery.data, hydrateFromServer]);

  useEffect(() => {
    if (!attemptId || !timerQuery.data) return;
    setClockSync(attemptId, timerQuery.data.serverUtcNow, timerQuery.data.expiresAt);
  }, [attemptId, timerQuery.data, setClockSync]);

  // Mark current question visited
  useEffect(() => {
    if (attemptId && currentQuestion) {
      markVisited(attemptId, currentQuestion.id);
    }
  }, [attemptId, currentQuestion, markVisited]);

  // SignalR Proctoring Hub
  const { connection: proctoringHub } = useSignalR(
    '/hubs/proctoring',
    Boolean(attemptQuery.data && attemptQuery.data.status === AttemptStatus.InProgress),
  );

  // Start or resume ProctoringSession
  useEffect(() => {
    const attempt = attemptQuery.data;
    const exam = examQuery.data;
    if (!attempt || !exam || attempt.status !== AttemptStatus.InProgress) return;

    let active = true;
    proctoringApi
      .startSession({ attemptId: attempt.id, examId: exam.examId })
      .then((res) => {
        if (active) {
          setProctoringSessionId(res.session.id);
          setViolationCount(res.session.totalViolations);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [attemptQuery.data, examQuery.data]);

  // Listen for Proctor alerts & suspension
  useEffect(() => {
    if (!proctoringHub) return;

    const handleAlert = (msg: string) => {
      setProctorAlert(msg);
      toast.warning('Proctor Alert', msg);
    };

    const handleSuspended = (payload: { reason?: string }) => {
      setIsSuspended(true);
      toast.error('Exam Suspended', payload?.reason ?? 'Suspended by proctor.');
    };

    proctoringHub.on('ProctorAlert', handleAlert);
    proctoringHub.on('ExamSuspended', handleSuspended);

    return () => {
      proctoringHub.off('ProctorAlert', handleAlert);
      proctoringHub.off('ExamSuspended', handleSuspended);
    };
  }, [proctoringHub, toast]);

  // Tab switch detection (coalesced to avoid duplicate request storms)
  useEffect(() => {
    const exam = examQuery.data;
    if (!exam?.settings?.preventTabSwitch || !proctoringSessionId) return;

    const onVisibilityChange = () => {
      if (document.hidden && proctoringSessionId) {
        const now = Date.now();
        if (now - lastTabViolationAtRef.current < 2000) return;
        lastTabViolationAtRef.current = now;

        setViolationCount((c) => c + 1);
        proctoringApi
          .reportViolation({
            sessionId: proctoringSessionId,
            type: ViolationType.TabSwitch,
            description: 'Student switched browser tab or minimized window during exam.',
            severity: ViolationSeverity.Medium,
          })
          .catch(() => undefined);
        proctoringHub
          ?.invoke('ReportViolation', proctoringSessionId, 'TabSwitch', 'Tab switched during exam')
          .catch(() => undefined);
        toast.warning('Tab switch recorded', 'Please stay focused on the exam window.');
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [examQuery.data, proctoringSessionId, proctoringHub, toast]);

  const transmitResponse = useCallback(
    async (questionId: string, answer: SubmitAnswerRequest, revision: number, clientRequestId: string) => {
      try {
        const ack: SaveResponseResult = await attemptsApi.saveResponse(attemptId, questionId, {
          ...answer,
          revision,
          clientRequestId,
        });
        markQuestionSaved(attemptId, questionId, ack.revision, ack.savedAtUtc);
      } catch (err) {
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        const networkDown = isOffline || (isAxiosError(err) && !err.response);
        const conflictRev =
          isAxiosError<{ revision?: number }>(err) && err.response?.status === 409
            ? err.response.data?.revision
            : undefined;
        const msg = extractApiError(err, 'Could not save answer').message;
        markQuestionSaveFailed(attemptId, questionId, networkDown, msg, conflictRev);
        if (!networkDown && conflictRev === undefined) {
          toast.error('Could not save answer', msg);
        }
      }
    },
    [attemptId, markQuestionSaved, markQuestionSaveFailed, toast],
  );

  const flushPendingQueue = useCallback(async () => {
    const sess = useExamAttemptStore.getState().getSession(attemptId);
    if (!sess.pendingQuestionIds.length) return;
    setSaveStatus(attemptId, 'saving');
    for (const qId of [...sess.pendingQuestionIds]) {
      const latest = useExamAttemptStore.getState().getSession(attemptId);
      const ans = latest.answers[qId];
      if (!ans) continue;
      const rev = latest.revisions[qId] ?? 1;
      const key = latest.pendingClientKeys[qId] ?? '';
      await transmitResponse(qId, ans, rev, key);
    }
  }, [attemptId, setSaveStatus, transmitResponse]);

  useEffect(() => {
    const onOnline = () => {
      flushPendingQueue().catch(() => undefined);
    };
    const onOffline = () => {
      if (attemptId) setSaveStatus(attemptId, 'offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [attemptId, flushPendingQueue, setSaveStatus]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (isSubmitting) return;
      setSubmitting(attemptId, true);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      await flushPendingQueue().catch(() => undefined);
      await attemptsApi.submitAttempt(attemptId);
      if (proctoringSessionId) {
        await proctoringApi.endSession(proctoringSessionId).catch(() => undefined);
      }
    },
    onSuccess: () => {
      clearAttemptRecovery(attemptId);
      toast.success('Exam submitted', 'Your responses have been recorded.');
      navigate('/results', { replace: true });
    },
    onError: (err) => {
      setSubmitting(attemptId, false);
      toast.error('Submission failed', extractApiError(err).message);
    },
  });

  // Authoritative server-synced countdown timer & auto-submit
  useEffect(() => {
    const attempt = attemptQuery.data;
    const exam = examQuery.data;
    if (!attempt || !exam || attempt.status !== AttemptStatus.InProgress) return;

    const totalAllottedSec = (exam.durationMinutes + (attempt.extraTimeGrantedMinutes || 0)) * 60;
    const startMs = new Date(attempt.startedAt).getTime();

    const updateTick = () => {
      const sess = useExamAttemptStore.getState().getSession(attemptId);
      const synchronizedNowMs = Date.now() + (sess.serverOffsetMs || 0);
      let rem: number;
      if (sess.expiresAtMs !== null) {
        rem = Math.max(0, Math.ceil((sess.expiresAtMs - synchronizedNowMs) / 1000));
      } else {
        const elapsedSec = Math.floor((synchronizedNowMs - startMs) / 1000) - (attempt.totalPausedSeconds || 0);
        rem = Math.max(0, totalAllottedSec - elapsedSec);
      }
      setRemainingSeconds(rem);

      if (rem === 0 && exam.settings?.enableAutoSubmit && !autoSubmittedRef.current && !sess.isSubmitting) {
        autoSubmittedRef.current = true;
        submitMutation.mutate();
      }
    };

    updateTick();
    const interval = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptQuery.data, examQuery.data, attemptId]);

  // Webcam toggle & snapshot capture
  const stopWebcam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setWebcamActive(false);
  }, []);

  useEffect(() => stopWebcam, [stopWebcam]);

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setWebcamActive(true);
    } catch {
      toast.error('Camera unavailable', 'Could not access webcam permissions.');
    }
  };

  const captureAndSendSnapshot = async () => {
    if (!videoRef.current || !proctoringSessionId) return;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    const base64 = dataUrl.split(',')[1] ?? '';

    try {
      const res = await proctoringApi.submitSnapshot({
        sessionId: proctoringSessionId,
        imageBase64: base64,
        type: SnapshotType.Manual,
      });
      setLastAiAnalysis(res.analysis ?? null);
      proctoringHub?.invoke('SendFrame', proctoringSessionId, dataUrl).catch(() => undefined);
      toast.info('Snapshot analyzed', res.analysis?.faceDetected ? 'Face verified' : 'Check camera framing');
    } catch (err) {
      toast.error('Snapshot failed', extractApiError(err).message);
    }
  };

  const handleSaveCurrent = useCallback(
    (nextAns: SubmitAnswerRequest) => {
      if (!currentQuestion || !attemptId) return;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const isOnline = typeof navigator === 'undefined' || navigator.onLine;
      const { revision, clientRequestId } = stageLocalAnswer(attemptId, currentQuestion.id, nextAns, isOnline);
      if (isOnline) {
        void transmitResponse(currentQuestion.id, nextAns, revision, clientRequestId);
      }
    },
    [attemptId, currentQuestion, stageLocalAnswer, transmitResponse],
  );

  const handleDebouncedTextChange = useCallback(
    (nextAns: SubmitAnswerRequest) => {
      if (!currentQuestion || !attemptId) return;
      const qId = currentQuestion.id;
      const isOnline = typeof navigator === 'undefined' || navigator.onLine;
      const { revision, clientRequestId } = stageLocalAnswer(attemptId, qId, nextAns, isOnline);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      if (isOnline) {
        debounceTimerRef.current = window.setTimeout(() => {
          debounceTimerRef.current = null;
          void transmitResponse(qId, nextAns, revision, clientRequestId);
        }, 450);
      }
    },
    [attemptId, currentQuestion, stageLocalAnswer, transmitResponse],
  );

  const toggleFlag = async () => {
    if (!currentQuestion) return;
    const isFlagged = !flaggedMap[currentQuestion.id];
    setFlagLocal(attemptId, currentQuestion.id, isFlagged);
    try {
      if (isFlagged) {
        await attemptsApi.markReview(attemptId, currentQuestion.id);
      } else {
        await attemptsApi.unmarkReview(attemptId, currentQuestion.id);
      }
    } catch (err) {
      toast.error('Flag update failed', extractApiError(err).message);
    }
  };

  if (attemptQuery.isLoading || examQuery.isLoading) {
    return <Skeleton className="h-[520px] w-full" />;
  }

  if (attemptQuery.isError || !attemptQuery.data) {
    return <ErrorBanner error={attemptQuery.error} onRetry={() => attemptQuery.refetch()} />;
  }

  const attempt = attemptQuery.data;
  const exam = examQuery.data;

  if (isSuspended || attempt.status !== AttemptStatus.InProgress) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-7 w-7 text-amber-600" />}
        title={isSuspended ? 'Exam Session Suspended' : `Attempt Status: ${AttemptStatus[attempt.status]}`}
        description={
          isSuspended
            ? 'A proctor has suspended this exam session.'
            : 'This exam attempt is no longer in progress.'
        }
        action={<Button onClick={() => navigate('/results')}>View Results</Button>}
      />
    );
  }

  const currentAns: SubmitAnswerRequest = currentQuestion
    ? localAnswers[currentQuestion.id] ?? { selectedOptions: [] }
    : { selectedOptions: [] };

  const isAnswered = (qId: string) => {
    const a = localAnswers[qId];
    if (!a) return false;
    return Boolean(
      a.selectedOption || (a.selectedOptions && a.selectedOptions.length > 0) || a.textAnswer || a.codeAnswer,
    );
  };

  const currentSection = exam?.sections?.find(
    (s) => currentQuestion && s.questionIds.includes(currentQuestion.id),
  );
  const currentQuestionMarks =
    currentSection?.marksPerQuestion ?? exam?.defaultMarksPerQuestion ?? 1;
  const currentQuestionNeg =
    currentSection?.negativeMarksPerQuestion ?? exam?.defaultNegativeMarksPerQuestion ?? 0;

  return (
    <div className="space-y-4">
      {/* Top Assessment Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            {exam?.examId} · Attempt {attempt.id.slice(0, 8)}
          </p>
          <h1 className="break-words text-base font-bold text-slate-900 sm:text-lg dark:text-white">{exam?.title}</h1>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
          {proctoringSessionId && (
            <Badge variant={violationCount > 0 ? 'warning' : 'success'}>
              Violations: {violationCount}
            </Badge>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-bold text-slate-900 sm:px-3.5 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
            <Clock className="h-4 w-4 text-indigo-600" />
            <span>{remainingSeconds !== null ? formatCountdown(remainingSeconds) : '--:--'}</span>
          </div>
          <Button
            variant="primary"
            size="sm"
            className="sm:h-10 sm:px-4"
            disabled={isSubmitting || submitMutation.isPending}
            onClick={() => setSubmitOpen(true)}
            leftIcon={<Send className="h-4 w-4" />}
          >
            Submit Exam
          </Button>
        </div>
      </div>

      {proctorAlert && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Proctor Message: {proctorAlert}</span>
        </div>
      )}

      {questionsQuery.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : questions.length === 0 ? (
        <EmptyState
          title="No questions attached to this exam"
          description="Ask the instructor to attach questions from the Question Bank in the Exam Builder."
          action={<Button onClick={() => navigate(`/exams/${exam?.examId}`)}>Back to Exam</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          {/* Active Question Card */}
          <Card className="lg:col-span-3">
            <CardHeader
              title={`Question ${currentIdx + 1} of ${questions.length} · ID #${
                currentQuestion.displayQuestionId ||
                formatQuestionDisplayId(exam?.examId ?? attemptQuery.data?.examId, currentIdx + 1)
              }`}
              description={`${currentSection ? `${currentSection.title} · ` : ''}${QuestionType[currentQuestion.type]} · +${currentQuestionMarks} marks${currentQuestionNeg > 0 ? ` / -${currentQuestionNeg} wrong` : ''}`}
              action={
                <Button
                  size="sm"
                  variant={flaggedMap[currentQuestion.id] ? 'secondary' : 'outline'}
                  onClick={toggleFlag}
                  leftIcon={<Flag className="h-3.5 w-3.5" />}
                >
                  {flaggedMap[currentQuestion.id] ? 'Flagged' : 'Mark for Review'}
                </Button>
              }
            />
            <CardBody className="space-y-5">
              <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-white">
                {currentQuestion.questionText}
              </p>

              {currentQuestion.codeSnippet && (
                <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-100">
                  {currentQuestion.codeSnippet}
                </pre>
              )}

              {/* Answer Input by QuestionType */}
              {(currentQuestion.type === QuestionType.MCQ ||
                currentQuestion.type === QuestionType.TrueFalse) && (
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt, optIdx) => {
                    const selected = currentAns.selectedOption === opt.id;
                    const qDisplayId =
                      currentQuestion.displayQuestionId ||
                      formatQuestionDisplayId(exam?.examId ?? attemptQuery.data?.examId, currentIdx + 1);
                    const optDisplayId = opt.displayId || formatOptionDisplayId(qDisplayId, optIdx + 1);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          handleSaveCurrent({
                            ...currentAns,
                            selectedOption: opt.id,
                            selectedOptions: [opt.id],
                          })
                        }
                        className={
                          selected
                            ? 'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-indigo-600 bg-indigo-50/70 px-4 py-3 text-left text-sm font-medium text-indigo-950 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-white'
                            : 'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800/50'
                        }
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={
                              selected
                                ? 'flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white'
                                : 'h-5 w-5 shrink-0 rounded-full border border-slate-300 dark:border-slate-600'
                            }
                          >
                            {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
                          </span>
                          <span className="min-w-0 break-words">{opt.text}</span>
                        </div>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {optDisplayId}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === QuestionType.MultipleCorrect && (
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt, optIdx) => {
                    const selected = (currentAns.selectedOptions ?? []).includes(opt.id);
                    const qDisplayId =
                      currentQuestion.displayQuestionId ||
                      formatQuestionDisplayId(exam?.examId ?? attemptQuery.data?.examId, currentIdx + 1);
                    const optDisplayId = opt.displayId || formatOptionDisplayId(qDisplayId, optIdx + 1);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const prev = currentAns.selectedOptions ?? [];
                          const next = selected ? prev.filter((id) => id !== opt.id) : [...prev, opt.id];
                          handleSaveCurrent({ ...currentAns, selectedOptions: next });
                        }}
                        className={
                          selected
                            ? 'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-indigo-600 bg-indigo-50/70 px-4 py-3 text-left text-sm font-medium dark:border-indigo-500 dark:bg-indigo-950/50'
                            : 'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50'
                        }
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input type="checkbox" readOnly checked={selected} className="h-4 w-4 rounded" />
                          <span className="min-w-0 break-words">{opt.text}</span>
                        </div>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {optDisplayId}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(currentQuestion.type === QuestionType.Subjective ||
                currentQuestion.type === QuestionType.LongAnswer) && (
                <div className="space-y-2">
                  <Textarea
                    label="Your Answer"
                    rows={currentQuestion.type === QuestionType.LongAnswer ? 8 : 4}
                    placeholder="Type your response..."
                    value={currentAns.textAnswer ?? ''}
                    onChange={(e) =>
                      handleDebouncedTextChange({ ...currentAns, textAnswer: e.target.value })
                    }
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={saveStatus === 'saving'}
                    onClick={() => handleSaveCurrent(currentAns)}
                  >
                    Save Response
                  </Button>
                </div>
              )}

              {currentQuestion.type === QuestionType.FillInTheBlanks && (
                <div className="space-y-2">
                  <Input
                    label="Your Answer"
                    placeholder="Enter your answer..."
                    value={currentAns.textAnswer ?? ''}
                    onChange={(e) =>
                      handleDebouncedTextChange({ ...currentAns, textAnswer: e.target.value })
                    }
                  />
                  <Button size="sm" variant="outline" onClick={() => handleSaveCurrent(currentAns)}>
                    Save Response
                  </Button>
                </div>
              )}

              {currentQuestion.type === QuestionType.CodeEvaluation && (
                <div className="space-y-2">
                  <Textarea
                    label="Code Solution"
                    rows={10}
                    className="font-mono text-xs"
                    placeholder="// Write your solution code..."
                    value={currentAns.codeAnswer ?? ''}
                    onChange={(e) =>
                      handleDebouncedTextChange({ ...currentAns, codeAnswer: e.target.value })
                    }
                  />
                  <Button size="sm" variant="outline" onClick={() => handleSaveCurrent(currentAns)}>
                    Save Code
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <Button
                  variant="outline"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                >
                  Previous
                </Button>
                <span className="order-first w-full text-center text-xs text-slate-500 sm:order-none sm:w-auto dark:text-slate-400">
                  {saveStatus === 'saving'
                    ? 'Saving...'
                    : saveStatus === 'offline'
                      ? 'Offline · queued for retry'
                      : saveStatus === 'error'
                        ? 'Save issue · retry queued'
                        : saveStatus === 'saved' && lastSavedAt
                          ? `Saved at ${new Date(lastSavedAt).toLocaleTimeString()}`
                          : 'Ready'}
                </span>
                <Button
                  variant="outline"
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  rightIcon={<ChevronRight className="h-4 w-4" />}
                >
                  Next
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* Palette & Proctoring Monitor */}
          <div className="space-y-4">
            <Card>
              <CardHeader title="Question Palette" />
              <CardBody>
                <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
                  {questions.map((q, i) => {
                    const answered = isAnswered(q.id);
                    const flagged = Boolean(flaggedMap[q.id]);
                    const active = i === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        title={`Question ID #${q.displayQuestionId || formatQuestionDisplayId(exam?.examId ?? attemptQuery.data?.examId, i + 1)}`}
                        onClick={() => setCurrentIdx(i)}
                        className={
                          active
                            ? 'h-9 cursor-pointer rounded-lg border-2 border-indigo-600 bg-indigo-600 text-xs font-bold text-white'
                            : flagged
                              ? 'h-9 cursor-pointer rounded-lg border border-amber-400 bg-amber-50 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : answered
                                ? 'h-9 cursor-pointer rounded-lg border border-emerald-400 bg-emerald-50 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : visitedIds.has(q.id)
                                  ? 'h-9 cursor-pointer rounded-lg border border-slate-300 bg-slate-100 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                  : 'h-9 cursor-pointer rounded-lg border border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800'
                        }
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Answered
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" /> Flagged
                  </span>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Proctoring Feed" />
              <CardBody className="space-y-3">
                <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-slate-950 text-slate-400">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={webcamActive ? 'h-full w-full object-cover' : 'hidden'}
                  />
                  {!webcamActive && (
                    <div className="text-center text-xs">
                      <VideoOff className="mx-auto mb-1 h-5 w-5" />
                      <span>Camera inactive</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    size="xs"
                    variant="outline"
                    className="flex-1"
                    onClick={webcamActive ? stopWebcam : startWebcam}
                    leftIcon={<Camera className="h-3.5 w-3.5" />}
                  >
                    {webcamActive ? 'Stop Cam' : 'Enable Cam'}
                  </Button>
                  {webcamActive && (
                    <Button size="xs" className="flex-1" onClick={captureAndSendSnapshot}>
                      Verify Frame
                    </Button>
                  )}
                </div>

                {lastAiAnalysis && (
                  <div className="rounded-xl bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/60">
                    <p className="font-semibold">
                      AI Check: {lastAiAnalysis.faceDetected ? 'Face detected' : 'No face'} ({Math.round(lastAiAnalysis.confidenceScore * 100)}%)
                    </p>
                    {lastAiAnalysis.warnings.map((w, i) => (
                      <p key={i} className="text-amber-600 dark:text-amber-400">
                        • {w}
                      </p>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        onConfirm={() => submitMutation.mutate()}
        variant="primary"
        title="Submit Exam Attempt"
        confirmLabel="Submit Final Answers"
        isLoading={submitMutation.isPending}
        message={`You have answered ${Object.keys(localAnswers).filter((k) => isAnswered(k)).length} of ${questions.length} questions. Once submitted, you cannot edit your answers.`}
      />
    </div>
  );
}
