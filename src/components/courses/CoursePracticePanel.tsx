import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError, formatDate } from '@/lib/utils';
import type { CoursePracticeSession } from '@/types/course.types';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';

interface LocalPracticeAnswer {
  selectedOption?: string;
  selectedOptions: string[];
  textAnswer?: string;
}

export function CoursePracticePanel({ courseId }: { courseId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [difficultyId, setDifficultyId] = useState('');
  const [questionCount, setQuestionCount] = useState('10');

  const [activeSession, setActiveSession] = useState<CoursePracticeSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, LocalPracticeAnswer>>({});
  const [currentIdx, setCurrentIdx] = useState(0);

  const catalogQuery = useQuery({
    queryKey: ['courses', courseId, 'practice-catalog'],
    queryFn: () => coursesApi.getPracticeCatalog(courseId),
    enabled: Boolean(courseId),
  });

  const historyQuery = useQuery({
    queryKey: ['courses', courseId, 'practice-history'],
    queryFn: () => coursesApi.getPracticeHistory(courseId),
    enabled: Boolean(courseId),
  });

  const catalog = catalogQuery.data;
  const filteredTopics = useMemo(() => {
    if (!catalog) return [];
    if (!subjectId) return catalog.topics;
    return catalog.topics.filter((t) => t.subjectId === subjectId || !t.subjectId);
  }, [catalog, subjectId]);

  const availableCount = useMemo(() => {
    if (!catalog) return 0;
    if (topicId) {
      return catalog.topics.find((t) => t.id === topicId)?.questionCount ?? 0;
    }
    if (subjectId) {
      return catalog.subjects.find((s) => s.id === subjectId)?.questionCount ?? 0;
    }
    return catalog.totalAvailableQuestions;
  }, [catalog, subjectId, topicId]);

  const startMutation = useMutation({
    mutationFn: () =>
      coursesApi.startPracticeTest(courseId, {
        subjectId: subjectId || undefined,
        topicId: topicId || undefined,
        difficultyId: difficultyId || undefined,
        questionCount: Number(questionCount) || 10,
      }),
    onSuccess: (res) => {
      setActiveSession(res.session);
      setAnswers({});
      setCurrentIdx(0);
      toast.success('Practice test ready', `${res.session.totalQuestions} question(s) generated.`);
    },
    onError: (err) => toast.error('Could not generate practice test', extractApiError(err).message),
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      if (!activeSession) throw new Error('No active session');
      const payload = activeSession.items.map((item) => {
        const a = answers[item.questionId];
        return {
          questionId: item.questionId,
          selectedOption: a?.selectedOption ?? null,
          selectedOptions: a?.selectedOptions ?? [],
          textAnswer: a?.textAnswer ?? null,
        };
      });
      return coursesApi.submitPracticeTest(courseId, activeSession.sessionId, payload);
    },
    onSuccess: (res) => {
      setActiveSession(res.session);
      queryClient.invalidateQueries({ queryKey: ['courses', courseId, 'practice-history'] });
      toast.success(
        'Practice test graded',
        `Score: ${res.session.score} / ${res.session.maxScore} (${res.session.percentage}%)`,
      );
    },
    onError: (err) => toast.error('Submission failed', extractApiError(err).message),
  });

  const loadHistorySessionMutation = useMutation({
    mutationFn: (sessionId: string) => coursesApi.getPracticeSession(courseId, sessionId),
    onSuccess: (session) => {
      setActiveSession(session);
      setCurrentIdx(0);
    },
    onError: (err) => toast.error('Could not load session', extractApiError(err).message),
  });

  const isCompleted = activeSession?.status === 'Completed';
  const currentItem = activeSession?.items[currentIdx];

  const handleSubjectChange = (nextSubId: string) => {
    setSubjectId(nextSubId);
    setTopicId('');
  };

  return (
    <Card>
      <CardHeader
        title="Topic &amp; Subject Practice Test"
        description="Auto-generate self-practice quizzes from verified Question Bank items (with instant explanations)."
        action={<Sparkles className="h-4 w-4 text-indigo-600" />}
      />
      <CardBody className="space-y-4">
        {!activeSession ? (
          <>
            {catalogQuery.isLoading ? (
              <Skeleton className="h-28 w-full" />
            ) : !catalog || catalog.totalAvailableQuestions === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No Question Bank questions with practice answer keys are available yet. Ask your instructor to upload Question Bank items with Correct Options set.
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Select
                    label="Subject"
                    placeholder={`All Subjects (${catalog.totalAvailableQuestions})`}
                    value={subjectId}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    options={catalog.subjects.map((s) => ({
                      label: `${s.name} (${s.questionCount} Qs)`,
                      value: s.id,
                    }))}
                  />
                  <Select
                    label="Topic"
                    placeholder="All Topics"
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    options={filteredTopics.map((t) => ({
                      label: `${t.name} (${t.questionCount} Qs)`,
                      value: t.id,
                    }))}
                  />
                  <Select
                    label="Difficulty"
                    placeholder="Mixed Difficulty"
                    value={difficultyId}
                    onChange={(e) => setDifficultyId(e.target.value)}
                    options={[
                      { label: 'Easy', value: 'Easy' },
                      { label: 'Medium', value: 'Medium' },
                      { label: 'Hard', value: 'Hard' },
                      { label: 'Expert', value: 'Expert' },
                    ]}
                  />
                  <Select
                    label="Questions"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(e.target.value)}
                    options={[
                      { label: '5 Questions', value: '5' },
                      { label: '10 Questions', value: '10' },
                      { label: '15 Questions', value: '15' },
                      { label: '20 Questions', value: '20' },
                      { label: '30 Questions', value: '30' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>{availableCount}</strong> practice question(s) ready for your filter
                  </span>
                  <Button
                    size="sm"
                    disabled={availableCount === 0}
                    isLoading={startMutation.isPending}
                    onClick={() => startMutation.mutate()}
                    leftIcon={<Play className="h-4 w-4" />}
                  >
                    Generate Practice Test
                  </Button>
                </div>
              </div>
            )}

            {(historyQuery.data ?? []).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Recent Practice Attempts
                </p>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {(historyQuery.data ?? []).slice(0, 5).map((h) => (
                    <div
                      key={h.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {h.subjectName} · {h.topicName}
                        </p>
                        <p className="text-slate-500">
                          {h.status === 'Completed'
                            ? `Score ${h.score}/${h.maxScore} (${h.percentage}%)`
                            : 'In Progress'}{' '}
                          · {formatDate(h.startedAtUtc)}
                        </p>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => loadHistorySessionMutation.mutate(h.sessionId)}
                      >
                        {h.status === 'Completed' ? 'Review Answers' : 'Continue'}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : isCompleted ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/50 dark:bg-emerald-950/30">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  Practice Result · {activeSession.sessionId}
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  {activeSession.score} / {activeSession.maxScore} ({activeSession.percentage}%)
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {activeSession.subjectName} · {activeSession.topicName}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setActiveSession(null)}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                New Practice Test
              </Button>
            </div>

            <div className="space-y-3">
              {activeSession.items.map((item) => (
                <div
                  key={item.questionId}
                  className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-sm dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 font-medium text-slate-900 dark:text-white">
                      <span className="mr-1.5 font-mono text-xs font-bold text-indigo-600">
                        Q{item.questionNo}.
                      </span>
                      {item.questionText}
                    </p>
                    {item.isCorrect ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> Correct
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        <XCircle className="h-3 w-3" /> Incorrect
                      </Badge>
                    )}
                  </div>

                  {item.options.length > 0 ? (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {item.options.map((opt) => {
                        const isPicked =
                          item.selectedOption === opt.id ||
                          item.selectedOptions.includes(opt.id);
                        const isRight =
                          item.correctAnswer === opt.id ||
                          item.correctOptions.includes(opt.id);
                        return (
                          <div
                            key={opt.id}
                            className={
                              isRight
                                ? 'flex items-center justify-between rounded-lg border border-emerald-500 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                                : isPicked
                                  ? 'flex items-center justify-between rounded-lg border border-rose-400 bg-rose-50/70 px-3 py-1.5 text-xs text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                                  : 'flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300'
                            }
                          >
                            <span>
                              <strong className="mr-1.5 font-mono">[{opt.optionNo}]</strong>
                              {opt.text}
                            </span>
                            {isRight && <span className="text-[10px] font-bold">Answer</span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-1 text-xs">
                      <p>
                        Your answer: <strong>{item.textAnswer || 'Skipped'}</strong>
                      </p>
                      <p className="text-emerald-700 dark:text-emerald-300">
                        Expected answer: <strong>{item.correctAnswer}</strong>
                      </p>
                    </div>
                  )}

                  {item.explanation && (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                      <strong>Explanation:</strong> {item.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : currentItem ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="primary">{activeSession.sessionId}</Badge>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Question {currentIdx + 1} of {activeSession.items.length}
                </span>
                <span className="text-slate-400">
                  {activeSession.subjectName} · {activeSession.topicName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="xs" variant="ghost" onClick={() => setActiveSession(null)}>
                  Exit
                </Button>
                <Button
                  size="sm"
                  isLoading={submitMutation.isPending}
                  onClick={() => submitMutation.mutate()}
                  leftIcon={<BookCheck className="h-4 w-4" />}
                >
                  Submit Practice
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium leading-relaxed text-slate-900 sm:text-base dark:text-white">
                <span className="mr-2 font-mono text-xs font-bold text-indigo-600">
                  Q{currentItem.questionNo}.
                </span>
                {currentItem.questionText}
              </p>

              {currentItem.codeSnippet && (
                <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3 font-mono text-xs text-slate-100">
                  {currentItem.codeSnippet}
                </pre>
              )}

              {currentItem.options.length > 0 ? (
                <div className="space-y-2">
                  {currentItem.options.map((opt) => {
                    const ans = answers[currentItem.questionId] ?? { selectedOptions: [] };
                    const isMulti = currentItem.type.toLowerCase().includes('multiple');
                    const selected = isMulti
                      ? ans.selectedOptions.includes(opt.id)
                      : ans.selectedOption === opt.id;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => {
                            const cur = prev[currentItem.questionId] ?? { selectedOptions: [] };
                            if (isMulti) {
                              const next = selected
                                ? cur.selectedOptions.filter((id) => id !== opt.id)
                                : [...cur.selectedOptions, opt.id];
                              return {
                                ...prev,
                                [currentItem.questionId]: { ...cur, selectedOptions: next },
                              };
                            }
                            return {
                              ...prev,
                              [currentItem.questionId]: {
                                ...cur,
                                selectedOption: opt.id,
                                selectedOptions: [opt.id],
                              },
                            };
                          })
                        }
                        className={
                          selected
                            ? 'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 border-indigo-600 bg-indigo-50/70 px-3.5 py-2.5 text-left text-sm font-medium dark:border-indigo-500 dark:bg-indigo-950/50'
                            : 'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-left text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50'
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {opt.optionNo}
                          </span>
                          <span>{opt.text}</span>
                        </span>
                        {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Input
                  label="Your Answer"
                  placeholder="Type your answer..."
                  value={answers[currentItem.questionId]?.textAnswer ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [currentItem.questionId]: {
                        ...(prev[currentItem.questionId] ?? { selectedOptions: [] }),
                        textAnswer: e.target.value,
                      },
                    }))
                  }
                />
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <div className="flex flex-wrap justify-center gap-1 sm:order-2">
                {activeSession.items.map((it, idx) => {
                  const ans = answers[it.questionId];
                  const answered = Boolean(
                    ans?.selectedOption ||
                      (ans?.selectedOptions?.length ?? 0) > 0 ||
                      ans?.textAnswer?.trim(),
                  );
                  return (
                    <button
                      key={it.questionId}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={
                        idx === currentIdx
                          ? 'h-8 w-8 cursor-pointer rounded-md bg-indigo-600 text-xs font-bold text-white sm:h-7 sm:w-7'
                          : answered
                            ? 'h-8 w-8 cursor-pointer rounded-md bg-emerald-100 text-xs font-bold text-emerald-800 sm:h-7 sm:w-7 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'h-8 w-8 cursor-pointer rounded-md border border-slate-200 text-xs text-slate-600 sm:h-7 sm:w-7 dark:border-slate-700 dark:text-slate-300'
                      }
                    >
                      {it.questionNo}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 sm:contents">
                <Button
                  size="sm"
                  variant="outline"
                  className="sm:order-1"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                >
                  Prev
                </Button>
                {currentIdx < activeSession.items.length - 1 ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="sm:order-3"
                    onClick={() => setCurrentIdx((i) => Math.min(activeSession.items.length - 1, i + 1))}
                    rightIcon={<ChevronRight className="h-4 w-4" />}
                  >
                    Next
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="sm:order-3"
                    isLoading={submitMutation.isPending}
                    onClick={() => submitMutation.mutate()}
                    rightIcon={<Clock className="h-4 w-4" />}
                  >
                    Finish
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
