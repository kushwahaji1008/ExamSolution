import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Shuffle, Sparkles, Trash2 } from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { questionsApi } from '@/api/questions.api';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError } from '@/lib/utils';
import { ExamStatus, ExamType, type AutoGenerateExamQuestionsResponse, type ExamDto } from '@/types/exam.types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

interface RuleDraft {
  id: string;
  sectionTitle: string;
  category: string;
  subject: string;
  topic: string;
  difficulty: string;
  count: number;
  marksPerQuestion: number;
  negativeMarksPerQuestion: number;
}

interface AutoGenerateExamModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'builder' | 'create-exam';
  onQuestionsGenerated?: (result: AutoGenerateExamQuestionsResponse) => void;
  onExamAutoCreated?: (exam: ExamDto) => void;
}

const createEmptyRule = (index: number): RuleDraft => ({
  id: crypto.randomUUID(),
  sectionTitle: `Section ${index + 1}`,
  category: '',
  subject: '',
  topic: '',
  difficulty: '',
  count: 5,
  marksPerQuestion: 1,
  negativeMarksPerQuestion: 0,
});

export function AutoGenerateExamModal({
  open,
  onClose,
  mode,
  onQuestionsGenerated,
  onExamAutoCreated,
}: AutoGenerateExamModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [examType, setExamType] = useState<ExamType>(ExamType.MCQ);
  const [status, setStatus] = useState<ExamStatus>(ExamStatus.Active);
  const [onlyPublished, setOnlyPublished] = useState(false);
  const [allowPartial, setAllowPartial] = useState(false);
  const [rules, setRules] = useState<RuleDraft[]>(() => [createEmptyRule(0)]);

  const categoriesQuery = useQuery({
    queryKey: queryKeys.questions.categories,
    queryFn: questionsApi.getCategories,
    enabled: open,
  });

  const subjectsQuery = useQuery({
    queryKey: queryKeys.questions.subjects(),
    queryFn: () => questionsApi.getSubjects(),
    enabled: open,
  });

  const topicsQuery = useQuery({
    queryKey: queryKeys.questions.topics(),
    queryFn: () => questionsApi.getTopics(),
    enabled: open,
  });

  const bankQuestionsQuery = useQuery({
    queryKey: queryKeys.questions.list(),
    queryFn: () => questionsApi.getAll(),
    enabled: open,
  });

  const categories = categoriesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];
  const bankQuestions = bankQuestionsQuery.data ?? [];

  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const topicById = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const countMatchingQuestions = (rule: RuleDraft): number => {
    return bankQuestions.filter((q) => {
      if (q.status === 5) return false; // Exclude Archived questions just like backend
      if (onlyPublished && q.status !== 4) return false;
      if (rule.category && q.categoryId !== rule.category) return false;
      if (rule.subject && q.subjectId !== rule.subject) return false;
      if (rule.topic && q.topicId !== rule.topic) return false;
      if (rule.difficulty && q.difficultyId.toLowerCase() !== rule.difficulty.toLowerCase()) return false;
      return true;
    }).length;
  };

  const updateRule = (id: string, patch: Partial<RuleDraft>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const totalRequested = rules.reduce((sum, r) => sum + Math.max(0, Number(r.count) || 0), 0);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const cleanedRules = rules.map((r, idx) => ({
        sectionTitle: r.sectionTitle.trim() || `Section ${idx + 1}`,
        category: r.category || undefined,
        subject: r.subject || undefined,
        topic: r.topic || undefined,
        difficulty: r.difficulty || undefined,
        count: Math.max(1, Number(r.count) || 1),
        marksPerQuestion: Math.max(0.01, Number(r.marksPerQuestion) || 1),
        negativeMarksPerQuestion: Math.max(0, Number(r.negativeMarksPerQuestion) || 0),
      }));

      if (mode === 'create-exam') {
        return {
          kind: 'created' as const,
          res: await examsApi.autoCreateExam({
            title: title.trim(),
            durationMinutes: Math.max(1, Number(durationMinutes) || 60),
            type: examType,
            status,
            onlyPublished,
            allowPartial,
            rules: cleanedRules,
          }),
        };
      }

      return {
        kind: 'selected' as const,
        res: await examsApi.autoGenerateQuestions({
          onlyPublished,
          allowPartial,
          rules: cleanedRules,
        }),
      };
    },
    onSuccess: (outcome) => {
      if (outcome.kind === 'created') {
        toast.success('Exam created automatically', outcome.res.message);
        queryClient.invalidateQueries({ queryKey: ['exams'] });
        onExamAutoCreated?.(outcome.res.exam);
        onClose();
        return;
      }

      toast.success('Random questions selected', outcome.res.message);
      onQuestionsGenerated?.(outcome.res);
      onClose();
    },
    onError: (err) => toast.error('Auto-generation failed', extractApiError(err).message),
  });

  const canSubmit =
    rules.length > 0 &&
    rules.every((r) => Number(r.count) > 0) &&
    (mode === 'builder' || title.trim().length >= 3);

  const disabledReason =
    mode === 'create-exam' && title.trim().length < 3
      ? 'Enter an Exam Title (at least 3 characters) to create.'
      : rules.some((r) => !Number(r.count) || Number(r.count) < 1)
        ? 'Each rule must request at least 1 question.'
        : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create-exam' ? 'Auto-Create Exam from Question Bank' : 'Auto-Select Random Questions by Subject / Topic'}
      description="Choose Subject, Topic, Difficulty (or leave filters open for any Bank question), and Question Count per section."
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {disabledReason ?? `${rules.length} section rule(s) · ${totalRequested} question(s) requested`}
          </span>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!canSubmit || generateMutation.isPending}
              isLoading={generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
              className="whitespace-normal text-left sm:whitespace-nowrap"
              leftIcon={<Sparkles className="h-4 w-4 shrink-0" />}
            >
              {mode === 'create-exam'
                ? `Create Exam (${totalRequested} Qs)`
                : `Generate ${totalRequested} Questions`}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {generateMutation.isError && (
          <ErrorBanner
            error={generateMutation.error}
            title="Could not auto-generate exam"
          />
        )}
        {mode === 'create-exam' && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="sm:col-span-2 lg:col-span-2">
              <Input
                label="Exam Title*"
                placeholder="e.g. Physics & Math Automated Test"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <Input
              label="Duration (Minutes)"
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
            <Select
              label="Exam Type"
              value={examType}
              onChange={(e) => setExamType(Number(e.target.value) as ExamType)}
              options={[
                { label: 'MCQ', value: ExamType.MCQ },
                { label: 'Mixed', value: ExamType.Mixed },
                { label: 'Subjective', value: ExamType.Subjective },
              ]}
            />
            <div className="sm:col-span-2 lg:col-span-1">
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(Number(e.target.value) as ExamStatus)}
                options={[
                  { label: 'Draft', value: ExamStatus.Draft },
                  { label: 'Active', value: ExamStatus.Active },
                  { label: 'Published', value: ExamStatus.Published },
                ]}
              />
            </div>
          </div>
        )}

        {/* Section / Subject / Topic Rules */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Section-wise Random Selection Rules
            </p>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setRules((prev) => [...prev, createEmptyRule(prev.length)])}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add Section / Rule
            </Button>
          </div>

          {rules.map((rule, idx) => {
            const availSubjects = rule.category
              ? subjects.filter((s) => s.categoryId === rule.category || !s.categoryId)
              : subjects;
            const availTopics = rule.subject
              ? topics.filter((t) => t.subjectId === rule.subject || !t.subjectId)
              : rule.category
                ? topics.filter((t) => availSubjects.some((s) => s.id === t.subjectId))
                : topics;
            const matchCount = countMatchingQuestions(rule);

            return (
              <div
                key={rule.id}
                className="space-y-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shuffle className="h-4 w-4 text-indigo-600" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Rule #{idx + 1}
                    </span>
                    <Badge variant={matchCount >= rule.count ? 'success' : 'warning'}>
                      {matchCount} available in Question Bank
                    </Badge>
                  </div>
                  {rules.length > 1 && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => setRules((prev) => prev.filter((r) => r.id !== rule.id))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Input
                    label="Section Title"
                    placeholder={`Section ${idx + 1}`}
                    value={rule.sectionTitle}
                    onChange={(e) => updateRule(rule.id, { sectionTitle: e.target.value })}
                  />
                  <Select
                    label="Category (Optional)"
                    placeholder="All Categories"
                    value={rule.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const curSub = subjectById.get(rule.subject);
                      const keepSub = !nextCat || !curSub || curSub.categoryId === nextCat;
                      updateRule(rule.id, {
                        category: nextCat,
                        subject: keepSub ? rule.subject : '',
                        topic: keepSub ? rule.topic : '',
                      });
                    }}
                    options={categories.map((c) => ({ label: c.name, value: c.id }))}
                  />
                  <Select
                    label="Subject"
                    placeholder="Select Subject"
                    value={rule.subject}
                    onChange={(e) => {
                      const nextSub = e.target.value;
                      const subObj = subjectById.get(nextSub);
                      const curTop = topicById.get(rule.topic);
                      const keepTop = !nextSub || !curTop || curTop.subjectId === nextSub;
                      updateRule(rule.id, {
                        subject: nextSub,
                        category: subObj?.categoryId && !rule.category ? subObj.categoryId : rule.category,
                        topic: keepTop ? rule.topic : '',
                        sectionTitle:
                          rule.sectionTitle === `Section ${idx + 1}` && subObj
                            ? subObj.name
                            : rule.sectionTitle,
                      });
                    }}
                    options={availSubjects.map((s) => ({ label: s.name, value: s.id }))}
                  />
                  <Select
                    label="Topic"
                    placeholder="All Topics"
                    value={rule.topic}
                    onChange={(e) => {
                      const nextTop = e.target.value;
                      const topObj = topicById.get(nextTop);
                      const subObj = topObj ? subjectById.get(topObj.subjectId) : undefined;
                      updateRule(rule.id, {
                        topic: nextTop,
                        subject: topObj?.subjectId && !rule.subject ? topObj.subjectId : rule.subject,
                        category:
                          subObj?.categoryId && !rule.category ? subObj.categoryId : rule.category,
                        sectionTitle:
                          (rule.sectionTitle === `Section ${idx + 1}` ||
                            (subObj && rule.sectionTitle === subObj.name)) &&
                          topObj
                            ? topObj.name
                            : rule.sectionTitle,
                      });
                    }}
                    options={availTopics.map((t) => ({ label: t.name, value: t.id }))}
                  />
                  <Select
                    label="Difficulty"
                    placeholder="Any"
                    value={rule.difficulty}
                    onChange={(e) => updateRule(rule.id, { difficulty: e.target.value })}
                    options={[
                      { label: 'Easy', value: 'Easy' },
                      { label: 'Medium', value: 'Medium' },
                      { label: 'Hard', value: 'Hard' },
                      { label: 'Expert', value: 'Expert' },
                    ]}
                  />
                  <Input
                    label="No. of Questions"
                    type="number"
                    min={1}
                    max={500}
                    value={rule.count}
                    onChange={(e) => updateRule(rule.id, { count: Number(e.target.value) })}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:max-w-xs sm:grid-cols-2">
                  <Input
                    label="Marks / Question"
                    type="number"
                    step="0.25"
                    min={0.01}
                    value={rule.marksPerQuestion}
                    onChange={(e) => updateRule(rule.id, { marksPerQuestion: Number(e.target.value) })}
                  />
                  <Input
                    label="Neg. Marks / Wrong"
                    type="number"
                    step="0.25"
                    min={0}
                    value={rule.negativeMarksPerQuestion}
                    onChange={(e) => updateRule(rule.id, { negativeMarksPerQuestion: Number(e.target.value) })}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Options */}
        <div className="flex flex-wrap gap-5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyPublished}
              onChange={(e) => setOnlyPublished(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>Pick from Published Question Bank questions only</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={allowPartial}
              onChange={(e) => setAllowPartial(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>If fewer questions exist than requested, pick all available</span>
          </label>
        </div>
      </div>
    </Modal>
  );
}
