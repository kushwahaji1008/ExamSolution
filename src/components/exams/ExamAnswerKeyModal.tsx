import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { useToast } from '@/context/ToastContext';
import { downloadBlob, extractApiError } from '@/lib/utils';
import { formatOptionDisplayId, formatQuestionDisplayId } from '@/lib/examDisplayIds';
import type {
  AnswerKeyQuestionRow,
  ExamAnswerKeyEvaluationSummary,
} from '@/types/exam.types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

interface ExamAnswerKeyModalProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  examTitle: string;
}

interface DraftAnswerEntry {
  correctOptions: string[];
  correctAnswer: string;
}

export function ExamAnswerKeyModal({
  open,
  onClose,
  examId,
  examTitle,
}: ExamAnswerKeyModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const csvInputRef = useRef<HTMLInputElement>(null);

  const [drafts, setDrafts] = useState<Record<string, DraftAnswerEntry>>({});
  const [publishResults, setPublishResults] = useState(false);
  const [lastSummary, setLastSummary] = useState<ExamAnswerKeyEvaluationSummary | null>(null);
  const [downloadingTpl, setDownloadingTpl] = useState(false);

  const workspaceQuery = useQuery({
    queryKey: ['exams', examId, 'answer-key'],
    queryFn: () => examsApi.getAnswerKeyWorkspace(examId),
    enabled: open && Boolean(examId),
  });

  useEffect(() => {
    if (!workspaceQuery.data) return;
    const next: Record<string, DraftAnswerEntry> = {};
    const allRows: AnswerKeyQuestionRow[] = [
      ...workspaceQuery.data.sections.flatMap((s) => s.questions),
      ...workspaceQuery.data.unsectionedQuestions,
    ];
    allRows.forEach((row) => {
      next[row.questionId] = {
        correctOptions: row.correctOptions ?? [],
        correctAnswer: row.correctAnswer ?? '',
      };
    });
    setDrafts(next);
  }, [workspaceQuery.data]);

  const allQuestions = useMemo(() => {
    if (!workspaceQuery.data) return [];
    return [
      ...workspaceQuery.data.sections.flatMap((s) => s.questions),
      ...workspaceQuery.data.unsectionedQuestions,
    ];
  }, [workspaceQuery.data]);

  const configuredCount = useMemo(
    () =>
      allQuestions.filter((q) => {
        const d = drafts[q.questionId];
        return Boolean(d && (d.correctOptions.length > 0 || d.correctAnswer.trim()));
      }).length,
    [allQuestions, drafts],
  );

  const toggleOption = (row: AnswerKeyQuestionRow, optionId: string) => {
    const isMulti = row.type.toLowerCase().includes('multiple');
    setDrafts((prev) => {
      const current = prev[row.questionId] ?? { correctOptions: [], correctAnswer: '' };
      let nextOptions: string[];
      if (isMulti) {
        nextOptions = current.correctOptions.includes(optionId)
          ? current.correctOptions.filter((id) => id !== optionId)
          : [...current.correctOptions, optionId];
      } else {
        nextOptions = current.correctOptions.includes(optionId) ? [] : [optionId];
      }
      return {
        ...prev,
        [row.questionId]: {
          correctOptions: nextOptions,
          correctAnswer: !isMulti && nextOptions.length === 1 ? nextOptions[0] : current.correctAnswer,
        },
      };
    });
  };

  const setTextAnswer = (questionId: string, value: string) => {
    setDrafts((prev) => {
      const current = prev[questionId] ?? { correctOptions: [], correctAnswer: '' };
      return {
        ...prev,
        [questionId]: {
          ...current,
          correctAnswer: value,
        },
      };
    });
  };

  const invalidateExamAndResults = () => {
    queryClient.invalidateQueries({ queryKey: ['exams', examId] });
    queryClient.invalidateQueries({ queryKey: ['exams'] });
    queryClient.invalidateQueries({ queryKey: ['results'] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const entries = Object.entries(drafts)
        .filter(([, val]) => val.correctOptions.length > 0 || val.correctAnswer.trim().length > 0)
        .map(([questionId, val]) => ({
          questionId,
          correctOptions: val.correctOptions,
          correctAnswer: val.correctAnswer.trim() || null,
        }));
      return examsApi.saveAnswerKey(examId, {
        entries,
        autoEvaluate: true,
        publishResults,
      });
    },
    onSuccess: (res) => {
      setLastSummary(res.evaluation ?? null);
      toast.success('Answer key saved', res.evaluation?.message ?? res.message);
      invalidateExamAndResults();
      workspaceQuery.refetch();
    },
    onError: (err) => toast.error('Could not save answer key', extractApiError(err).message),
  });

  const csvMutation = useMutation({
    mutationFn: (file: File) =>
      examsApi.importAnswerKeyCsv(examId, file, { autoEvaluate: true, publishResults }),
    onSuccess: (res) => {
      setLastSummary(res.evaluation ?? null);
      toast.success(
        'Answer key CSV imported',
        `${res.matchedCount} matched${res.failedCount > 0 ? `, ${res.failedCount} error(s)` : ''}.`,
      );
      invalidateExamAndResults();
      workspaceQuery.refetch();
    },
    onError: (err) => toast.error('CSV import failed', extractApiError(err).message),
  });

  const evaluateAllMutation = useMutation({
    mutationFn: () => examsApi.evaluateAllAttempts(examId, publishResults),
    onSuccess: (summary) => {
      setLastSummary(summary);
      toast.success('Attempts re-evaluated', summary.message);
      invalidateExamAndResults();
    },
    onError: (err) => toast.error('Evaluation failed', extractApiError(err).message),
  });

  const handleDownloadTemplate = async () => {
    setDownloadingTpl(true);
    try {
      const blob = await examsApi.downloadAnswerKeyTemplate(examId);
      downloadBlob(blob, `answer_key_${examId}.csv`);
    } catch (err) {
      toast.error('Download failed', extractApiError(err).message);
    } finally {
      setDownloadingTpl(false);
    }
  };

  const renderQuestionRow = (row: AnswerKeyQuestionRow, index: number) => {
    const draft = drafts[row.questionId] ?? { correctOptions: [], correctAnswer: '' };
    const isMulti = row.type.toLowerCase().includes('multiple');
    const hasChoices = row.options && row.options.length > 0;
    const displayQId = row.displayQuestionId ?? formatQuestionDisplayId(examId, index + 1);

    return (
      <div
        key={row.questionId}
        className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            <span className="mr-1.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
              Q{index + 1} (#{displayQId}).
            </span>
            {row.questionText}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge variant="neutral">{row.type}</Badge>
            {(draft.correctOptions.length > 0 || draft.correctAnswer.trim()) && (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" /> Key Set
              </Badge>
            )}
          </div>
        </div>

        {hasChoices ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {row.options.map((opt, optIdx) => {
              const selected = draft.correctOptions.includes(opt.id);
              const displayOptId = opt.displayId ?? formatOptionDisplayId(displayQId, optIdx + 1);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleOption(row, opt.id)}
                  className={
                    selected
                      ? 'flex cursor-pointer items-center justify-between gap-2 rounded-lg border-2 border-emerald-600 bg-emerald-50/70 px-3 py-2 text-left text-xs font-semibold text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800/50'
                  }
                >
                  <span className="min-w-0">
                    <span className="mr-1.5 font-mono font-bold">{opt.label}.</span>
                    <span className="mr-1.5 rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {displayOptId}
                    </span>
                    {opt.text}
                  </span>
                  {selected && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
                </button>
              );
            })}
            {isMulti && (
              <p className="sm:col-span-2 text-[11px] text-slate-400">
                Multiple correct answers can be selected.
              </p>
            )}
          </div>
        ) : (
          <Input
            placeholder="Enter exact expected answer (e.g., Fill in the Blanks) or grading key..."
            value={draft.correctAnswer}
            onChange={(e) => setTextAnswer(row.questionId, e.target.value)}
          />
        )}
      </div>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Post-Exam Answer Key — ${examTitle}`}
      description="Upload answers after the exam via UI or CSV to automatically evaluate all submitted attempts section-by-section."
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={publishResults}
              onChange={(e) => setPublishResults(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Publish auto-evaluated results to students immediately
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {workspaceQuery.data?.hasAnswerKey && (
              <Button
                variant="outline"
                isLoading={evaluateAllMutation.isPending}
                onClick={() => evaluateAllMutation.mutate()}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Re-Evaluate All
              </Button>
            )}
            <Button
              disabled={configuredCount === 0 || saveMutation.isPending}
              isLoading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Save Key &amp; Auto-Match ({configuredCount}/{allQuestions.length})
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* CSV Upload Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                Optional Bulk CSV Answer Key Upload
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Download the pre-filled CSV template for this exam, enter <code className="font-mono">A..F</code> / exact text / <code className="font-mono">A|C</code>, and import to auto-match all attempts.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) csvMutation.mutate(f);
              }}
            />
            <Button
              type="button"
              size="xs"
              variant="outline"
              isLoading={downloadingTpl}
              onClick={handleDownloadTemplate}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Download CSV Template
            </Button>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              isLoading={csvMutation.isPending}
              onClick={() => csvInputRef.current?.click()}
              leftIcon={<Upload className="h-3.5 w-3.5" />}
            >
              Import CSV Answer Key
            </Button>
          </div>
        </div>

        {lastSummary && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
            <span className="font-semibold">{lastSummary.message}</span>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="neutral">Attempts: {lastSummary.attemptsFound}</Badge>
              <Badge variant="success">Evaluated: {lastSummary.evaluatedCount}</Badge>
              <Badge variant="info">Published: {lastSummary.publishedCount}</Badge>
              {lastSummary.awaitingManualCount > 0 && (
                <Badge variant="warning">Manual Needed: {lastSummary.awaitingManualCount}</Badge>
              )}
            </div>
          </div>
        )}

        {workspaceQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : workspaceQuery.isError || !workspaceQuery.data ? (
          <ErrorBanner error={workspaceQuery.error} onRetry={() => workspaceQuery.refetch()} />
        ) : allQuestions.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No questions are assigned to this exam yet.
          </p>
        ) : (
          <div className="space-y-5">
            {workspaceQuery.data.sections.map((sec) => (
              <div key={sec.id} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800/70">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                    {sec.title}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Badge variant="success">+{sec.marksPerQuestion} marks</Badge>
                    <Badge variant="warning">-{sec.negativeMarksPerQuestion} wrong</Badge>
                    <Badge variant="neutral">{sec.questions.length} Qs</Badge>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {sec.questions.map((q, i) => renderQuestionRow(q, i))}
                </div>
              </div>
            ))}

            {workspaceQuery.data.unsectionedQuestions.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800/70">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                    General Questions
                  </span>
                  <Badge variant="neutral">
                    {workspaceQuery.data.unsectionedQuestions.length} Qs
                  </Badge>
                </div>
                <div className="space-y-2.5">
                  {workspaceQuery.data.unsectionedQuestions.map((q, i) => renderQuestionRow(q, i))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
