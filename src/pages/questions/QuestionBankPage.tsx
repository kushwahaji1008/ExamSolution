import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Database,
  Edit3,
  FolderTree,
  Globe,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { questionsApi } from '@/api/questions.api';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError } from '@/lib/utils';
import { createQuestionSchema, type CreateQuestionFormValues } from '@/schemas/question.schemas';
import { QuestionStatus, QuestionType, type QuestionDto, type QuestionOption } from '@/types/question.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { CsvBulkImportModal } from '@/components/questions/CsvBulkImportModal';
import { TaxonomyModal, type TaxonomyTab } from '@/components/questions/TaxonomyModal';

const typeLabels: Record<QuestionType, string> = {
  [QuestionType.MCQ]: 'Single Choice MCQ',
  [QuestionType.MultipleCorrect]: 'Multiple Correct',
  [QuestionType.TrueFalse]: 'True / False',
  [QuestionType.Subjective]: 'Short Subjective',
  [QuestionType.LongAnswer]: 'Long Essay',
  [QuestionType.CodeEvaluation]: 'Code Evaluation',
  [QuestionType.FillInTheBlanks]: 'Fill in the Blanks',
  [QuestionType.MatchFollowing]: 'Match the Following',
  [QuestionType.AssertionReason]: 'Assertion / Reason',
  [QuestionType.Numerical]: 'Numerical',
  [QuestionType.PassageBased]: 'Passage Based',
};

const defaultOptions = (): QuestionOption[] => [
  { id: crypto.randomUUID(), text: '' },
  { id: crypto.randomUUID(), text: '' },
  { id: crypto.randomUUID(), text: '' },
  { id: crypto.randomUUID(), text: '' },
];

export function QuestionBankPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [options, setOptions] = useState<QuestionOption[]>(defaultOptions);
  const [correctOptions, setCorrectOptions] = useState<string[]>([]);
  const [correctAnswerText, setCorrectAnswerText] = useState('');
  const [explanationText, setExplanationText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<QuestionDto | null>(null);

  const [taxonomyModalOpen, setTaxonomyModalOpen] = useState(false);
  const [taxonomyInitialTab, setTaxonomyInitialTab] = useState<TaxonomyTab>('categories');
  const [taxonomyAssignToForm, setTaxonomyAssignToForm] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  const questionsQuery = useQuery({
    queryKey: queryKeys.questions.list(
      categoryFilter || undefined,
      difficultyFilter || undefined,
      subjectFilter || undefined,
      topicFilter || undefined,
    ),
    queryFn: () =>
      questionsApi.getAll(
        categoryFilter || undefined,
        difficultyFilter || undefined,
        subjectFilter || undefined,
        topicFilter || undefined,
      ),
  });

  const categoriesQuery = useQuery({
    queryKey: queryKeys.questions.categories,
    queryFn: questionsApi.getCategories,
  });

  const subjectsQuery = useQuery({
    queryKey: queryKeys.questions.subjects(),
    queryFn: () => questionsApi.getSubjects(),
  });

  const topicsQuery = useQuery({
    queryKey: queryKeys.questions.topics(),
    queryFn: () => questionsApi.getTopics(),
  });

  const {
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateQuestionFormValues>({
    resolver: zodResolver(createQuestionSchema),
    defaultValues: {
      questionText: '',
      type: QuestionType.MCQ,
      difficultyId: 'Medium',
      categoryId: '',
      subjectId: '',
      topicId: '',
      codeSnippet: '',
    },
  });

  const selectedType = watch('type');
  const watchedCategoryId = watch('categoryId') ?? '';
  const watchedSubjectId = watch('subjectId') ?? '';
  const watchedTopicId = watch('topicId') ?? '';
  const needsOptions =
    selectedType === QuestionType.MCQ ||
    selectedType === QuestionType.MultipleCorrect ||
    selectedType === QuestionType.TrueFalse;

  const openCreateModal = () => {
    setEditingId(null);
    setOptions(defaultOptions());
    setCorrectOptions([]);
    setCorrectAnswerText('');
    setExplanationText('');
    reset({
      questionText: '',
      type: QuestionType.MCQ,
      difficultyId: 'Medium',
      categoryId: categoryFilter,
      subjectId: subjectFilter,
      topicId: topicFilter,
      codeSnippet: '',
    });
    setEditorOpen(true);
  };

  const openEditModal = async (q: QuestionDto) => {
    try {
      const full = await questionsApi.getById(q.id);
      setEditingId(full.id);
      setOptions(full.options.length > 0 ? full.options : defaultOptions());
      setCorrectOptions(full.correctOptions ?? (full.correctAnswer ? [full.correctAnswer] : []));
      setCorrectAnswerText(full.correctAnswer ?? '');
      setExplanationText(full.explanation ?? '');
      reset({
        questionText: full.questionText,
        type: full.type,
        difficultyId: full.difficultyId || 'Medium',
        categoryId: full.categoryId ?? '',
        subjectId: full.subjectId ?? '',
        topicId: full.topicId ?? '',
        codeSnippet: full.codeSnippet ?? '',
      });
      setEditorOpen(true);
    } catch (err) {
      toast.error('Failed to load question', extractApiError(err).message);
    }
  };

  const toggleCorrectOption = (optId: string) => {
    if (selectedType === QuestionType.MultipleCorrect) {
      setCorrectOptions((prev) =>
        prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId],
      );
    } else {
      setCorrectOptions((prev) => (prev.includes(optId) ? [] : [optId]));
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (vals: CreateQuestionFormValues) => {
      const cleanedOptions = needsOptions ? options.filter((o) => o.text.trim()) : [];
      const validOptIds = new Set(cleanedOptions.map((o) => o.id));
      const cleanCorrectOpts = needsOptions
        ? correctOptions.filter((id) => validOptIds.has(id))
        : [];
      const resolvedCorrectAns = needsOptions
        ? cleanCorrectOpts[0] ?? null
        : correctAnswerText.trim() || null;

      const practiceFields = {
        correctAnswer: resolvedCorrectAns,
        correctOptions: cleanCorrectOpts,
        explanation: explanationText.trim() || null,
      };

      if (editingId) {
        return questionsApi.update(editingId, {
          id: editingId,
          questionText: vals.questionText,
          type: vals.type,
          options: cleanedOptions,
          difficultyId: vals.difficultyId,
          categoryId: vals.categoryId || null,
          subjectId: vals.subjectId || null,
          topicId: vals.topicId || null,
          codeSnippet: vals.codeSnippet || null,
          ...practiceFields,
        });
      }

      return questionsApi.create({
        questionText: vals.questionText,
        type: vals.type,
        options: cleanedOptions,
        difficultyId: vals.difficultyId,
        categoryId: vals.categoryId || null,
        subjectId: vals.subjectId || null,
        topicId: vals.topicId || null,
        codeSnippet: vals.codeSnippet || null,
        ...practiceFields,
      });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Question updated' : 'Question created');
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      setEditorOpen(false);
    },
    onError: (err) => toast.error('Save failed', extractApiError(err).message),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, publish }: { id: string; publish: boolean }) =>
      publish ? questionsApi.publish(id) : questionsApi.unpublish(id),
    onSuccess: () => {
      toast.success('Question status updated');
      queryClient.invalidateQueries({ queryKey: ['questions'] });
    },
    onError: (err) => toast.error('Status update failed', extractApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => questionsApi.delete(id),
    onSuccess: () => {
      toast.success('Question deleted');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['questions'] });
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  const categories = categoriesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );
  const topicMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics],
  );

  const filterSubjects = useMemo(() => {
    if (!categoryFilter) return subjects;
    return subjects.filter((s) => s.categoryId === categoryFilter || !s.categoryId);
  }, [subjects, categoryFilter]);

  const filterTopics = useMemo(() => {
    if (subjectFilter) {
      return topics.filter((t) => t.subjectId === subjectFilter || !t.subjectId);
    }
    if (categoryFilter) {
      const catSubIds = new Set(filterSubjects.map((s) => s.id));
      return topics.filter((t) => catSubIds.has(t.subjectId));
    }
    return topics;
  }, [topics, subjectFilter, categoryFilter, filterSubjects]);

  const formSubjects = useMemo(() => {
    if (!watchedCategoryId) return subjects;
    return subjects.filter((s) => s.categoryId === watchedCategoryId || !s.categoryId);
  }, [subjects, watchedCategoryId]);

  const formTopics = useMemo(() => {
    if (watchedSubjectId) {
      return topics.filter((t) => t.subjectId === watchedSubjectId || !t.subjectId);
    }
    if (watchedCategoryId) {
      const catSubIds = new Set(formSubjects.map((s) => s.id));
      return topics.filter((t) => catSubIds.has(t.subjectId));
    }
    return topics;
  }, [topics, watchedSubjectId, watchedCategoryId, formSubjects]);

  const handleFormCategoryChange = (nextCategoryId: string) => {
    setValue('categoryId', nextCategoryId, { shouldDirty: true });
    if (nextCategoryId && watchedSubjectId) {
      const sub = subjectMap.get(watchedSubjectId);
      if (sub && sub.categoryId && sub.categoryId !== nextCategoryId) {
        setValue('subjectId', '', { shouldDirty: true });
        setValue('topicId', '', { shouldDirty: true });
      }
    }
  };

  const handleFormSubjectChange = (nextSubjectId: string) => {
    setValue('subjectId', nextSubjectId, { shouldDirty: true });
    const sub = subjectMap.get(nextSubjectId);
    if (sub?.categoryId && sub.categoryId !== watchedCategoryId) {
      setValue('categoryId', sub.categoryId, { shouldDirty: true });
    }
    if (nextSubjectId && watchedTopicId) {
      const top = topicMap.get(watchedTopicId);
      if (top && top.subjectId && top.subjectId !== nextSubjectId) {
        setValue('topicId', '', { shouldDirty: true });
      }
    }
  };

  const handleFormTopicChange = (nextTopicId: string) => {
    setValue('topicId', nextTopicId, { shouldDirty: true });
    const top = topicMap.get(nextTopicId);
    if (top?.subjectId && top.subjectId !== watchedSubjectId) {
      setValue('subjectId', top.subjectId, { shouldDirty: true });
      const sub = subjectMap.get(top.subjectId);
      if (sub?.categoryId && sub.categoryId !== watchedCategoryId) {
        setValue('categoryId', sub.categoryId, { shouldDirty: true });
      }
    }
  };

  const openTaxonomyManager = (initialTab: TaxonomyTab = 'categories', assignToForm = false) => {
    setTaxonomyInitialTab(initialTab);
    setTaxonomyAssignToForm(assignToForm);
    setTaxonomyModalOpen(true);
  };

  const filteredQuestions = useMemo(() => {
    return (questionsQuery.data ?? []).filter((q) => {
      if (statusFilter !== '' && q.status !== Number(statusFilter)) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        const catName = categoryNameMap.get(q.categoryId ?? '')?.toLowerCase() ?? '';
        const subName = subjectMap.get(q.subjectId ?? '')?.name.toLowerCase() ?? '';
        const topName = topicMap.get(q.topicId ?? '')?.name.toLowerCase() ?? '';
        const matches =
          q.questionText.toLowerCase().includes(s) ||
          catName.includes(s) ||
          subName.includes(s) ||
          topName.includes(s);
        if (!matches) return false;
      }
      return true;
    });
  }, [questionsQuery.data, statusFilter, search, categoryNameMap, subjectMap, topicMap]);

  const columns: TableColumn<QuestionDto>[] = [
    {
      key: 'text',
      header: 'Question',
      render: (q) => {
        const catName = categoryNameMap.get(q.categoryId ?? '');
        const subName = subjectMap.get(q.subjectId ?? '')?.name;
        const topName = topicMap.get(q.topicId ?? '')?.name;
        const hierarchy = [catName, subName, topName].filter(Boolean).join(' · ') || 'Uncategorized';
        return (
          <div className="max-w-md">
            <p className="line-clamp-2 font-medium text-slate-900 dark:text-white">{q.questionText}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {hierarchy} · {q.difficultyId || 'Standard'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'type',
      header: 'Type',
      render: (q) => <Badge variant="neutral">{typeLabels[q.type]}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (q) => {
        const hasPracticeKey =
          Boolean(q.correctAnswer?.trim()) || (q.correctOptions?.length ?? 0) > 0;
        return (
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant={q.status === QuestionStatus.Published ? 'success' : 'warning'}>
              {QuestionStatus[q.status]}
            </Badge>
            {hasPracticeKey && (
              <Badge variant="info">
                <CheckCircle2 className="h-3 w-3" /> Practice Key
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (q) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="xs"
            variant="outline"
            onClick={() =>
              publishMutation.mutate({
                id: q.id,
                publish: q.status !== QuestionStatus.Published,
              })
            }
            leftIcon={<Globe className="h-3.5 w-3.5" />}
          >
            {q.status === QuestionStatus.Published ? 'Unpublish' : 'Publish'}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => openEditModal(q)}>
            <Edit3 className="h-3.5 w-3.5" />
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setDeleteTarget(q)}>
            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Question Bank"
        description="Author, organize by category, subject & topic, and publish questions across MCQ, Subjective, and Code formats."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => openTaxonomyManager('categories', false)}
              leftIcon={<FolderTree className="h-4 w-4" />}
            >
              Categories & Topics
            </Button>
            <Button
              variant="outline"
              onClick={() => setCsvModalOpen(true)}
              leftIcon={<Upload className="h-4 w-4" />}
            >
              Import CSV
            </Button>
            <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
              Add Question
            </Button>
          </>
        }
      />

      <Card>
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 dark:border-slate-800">
          <Input
            placeholder="Search question, category, subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
          <Select
            value={categoryFilter}
            onChange={(e) => {
              const nextCat = e.target.value;
              setCategoryFilter(nextCat);
              const curSub = subjectMap.get(subjectFilter);
              if (nextCat && curSub && curSub.categoryId !== nextCat) {
                setSubjectFilter('');
                setTopicFilter('');
              }
            }}
            placeholder="All Categories"
            options={categories.map((c) => ({ label: c.name, value: c.id }))}
          />
          <Select
            value={subjectFilter}
            onChange={(e) => {
              const nextSub = e.target.value;
              setSubjectFilter(nextSub);
              const subObj = subjectMap.get(nextSub);
              if (subObj?.categoryId && !categoryFilter) {
                setCategoryFilter(subObj.categoryId);
              }
              const curTopic = topicMap.get(topicFilter);
              if (nextSub && curTopic && curTopic.subjectId !== nextSub) {
                setTopicFilter('');
              }
            }}
            placeholder="All Subjects"
            options={filterSubjects.map((s) => ({ label: s.name, value: s.id }))}
          />
          <Select
            value={topicFilter}
            onChange={(e) => {
              const nextTop = e.target.value;
              setTopicFilter(nextTop);
              const topObj = topicMap.get(nextTop);
              if (topObj?.subjectId && !subjectFilter) {
                setSubjectFilter(topObj.subjectId);
                const subObj = subjectMap.get(topObj.subjectId);
                if (subObj?.categoryId && !categoryFilter) {
                  setCategoryFilter(subObj.categoryId);
                }
              }
            }}
            placeholder="All Topics"
            options={filterTopics.map((t) => ({ label: t.name, value: t.id }))}
          />
          <Select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            placeholder="All Difficulties"
            options={[
              { label: 'Easy', value: 'Easy' },
              { label: 'Medium', value: 'Medium' },
              { label: 'Hard', value: 'Hard' },
              { label: 'Expert', value: 'Expert' },
            ]}
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { label: 'Draft', value: QuestionStatus.Draft },
              { label: 'Published', value: QuestionStatus.Published },
            ]}
          />
        </div>

        {questionsQuery.isError ? (
          <div className="p-4">
            <ErrorBanner error={questionsQuery.error} onRetry={() => questionsQuery.refetch()} />
          </div>
        ) : questionsQuery.isLoading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : (
          <DataTable
            data={filteredQuestions}
            columns={columns}
            rowKey={(q) => q.id}
            renderMobileCard={(q) => {
              const catName = categoryNameMap.get(q.categoryId ?? '');
              const subName = subjectMap.get(q.subjectId ?? '')?.name;
              const topName = topicMap.get(q.topicId ?? '')?.name;
              const hierarchy = [catName, subName, topName].filter(Boolean).join(' · ') || 'Uncategorized';
              const hasPracticeKey =
                Boolean(q.correctAnswer?.trim()) || (q.correctOptions?.length ?? 0) > 0;
              return (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral">{typeLabels[q.type]}</Badge>
                      <Badge variant={q.status === QuestionStatus.Published ? 'success' : 'warning'}>
                        {QuestionStatus[q.status]}
                      </Badge>
                      {hasPracticeKey && (
                        <Badge variant="info">
                          <CheckCircle2 className="h-3 w-3" /> Key
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">{q.difficultyId || 'Standard'}</span>
                  </div>
                  <p className="line-clamp-2 text-sm font-medium text-slate-900 dark:text-white">{q.questionText}</p>
                  <p className="text-xs text-slate-500">{hierarchy}</p>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        publishMutation.mutate({
                          id: q.id,
                          publish: q.status !== QuestionStatus.Published,
                        })
                      }
                      leftIcon={<Globe className="h-3.5 w-3.5" />}
                    >
                      {q.status === QuestionStatus.Published ? 'Unpublish' : 'Publish'}
                    </Button>
                    <Button size="xs" variant="ghost" aria-label="Edit question" onClick={() => openEditModal(q)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="xs" variant="ghost" aria-label="Delete question" onClick={() => setDeleteTarget(q)}>
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              );
            }}
            emptyState={
              <div className="p-6">
                <EmptyState
                  icon={<Database className="h-6 w-6" />}
                  title="No questions found"
                  description="Create your first question to build exams and assessments."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setCsvModalOpen(true)}
                        leftIcon={<Upload className="h-4 w-4" />}
                      >
                        Import CSV
                      </Button>
                      <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                        Add Question
                      </Button>
                    </div>
                  }
                />
              </div>
            }
          />
        )}
      </Card>

      {/* Question Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'Edit Question' : 'Create Question'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="question-form" isLoading={saveMutation.isPending}>
              {editingId ? 'Save Changes' : 'Create Question'}
            </Button>
          </>
        }
      >
        <form
          id="question-form"
          onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <Textarea
            label="Question Prompt"
            rows={3}
            placeholder="Write the full question prompt..."
            error={errors.questionText?.message}
            {...register('questionText')}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Question Type"
              options={Object.entries(typeLabels).map(([val, label]) => ({
                label,
                value: Number(val),
              }))}
              {...register('type', { valueAsNumber: true })}
            />
            <Select
              label="Difficulty"
              options={[
                { label: 'Easy', value: 'Easy' },
                { label: 'Medium', value: 'Medium' },
                { label: 'Hard', value: 'Hard' },
                { label: 'Expert', value: 'Expert' },
              ]}
              {...register('difficultyId')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </span>
                <button
                  type="button"
                  onClick={() => openTaxonomyManager('categories', true)}
                  className="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  + New
                </button>
              </div>
              <Select
                placeholder="Select category"
                value={watchedCategoryId}
                onChange={(e) => handleFormCategoryChange(e.target.value)}
                options={categories.map((c) => ({ label: c.name, value: c.id }))}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Subject
                </span>
                <button
                  type="button"
                  onClick={() => openTaxonomyManager('subjects', true)}
                  className="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  + New
                </button>
              </div>
              <Select
                placeholder="Select subject"
                value={watchedSubjectId}
                onChange={(e) => handleFormSubjectChange(e.target.value)}
                options={formSubjects.map((s) => ({ label: s.name, value: s.id }))}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Topic
                </span>
                <button
                  type="button"
                  onClick={() => openTaxonomyManager('topics', true)}
                  className="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  + New
                </button>
              </div>
              <Select
                placeholder="Select topic"
                value={watchedTopicId}
                onChange={(e) => handleFormTopicChange(e.target.value)}
                options={formTopics.map((t) => ({ label: t.name, value: t.id }))}
              />
            </div>
          </div>

          {needsOptions ? (
            <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    Answer Choices &amp; Practice Key
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Click the check badge to mark correct option(s) for student Course Practice Tests. Formal Exams keep separate external Answer Keys.
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => setOptions((prev) => [...prev, { id: crypto.randomUUID(), text: '' }])}
                  leftIcon={<Plus className="h-3 w-3" />}
                >
                  Option
                </Button>
              </div>
              {options.map((opt, idx) => {
                const isCorrect = correctOptions.includes(opt.id);
                return (
                <div key={opt.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCorrectOption(opt.id)}
                    title={isCorrect ? 'Marked as correct for practice' : 'Mark as correct for practice'}
                    className={
                      isCorrect
                        ? 'flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border-2 border-emerald-600 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }
                  >
                    {idx < 26 ? String.fromCharCode(65 + idx) : idx + 1}
                    {isCorrect && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </button>
                  <Input
                    placeholder={`Option ${idx + 1}`}
                    value={opt.text}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((o) => (o.id === opt.id ? { ...o, text: e.target.value } : o)),
                      )
                    }
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove option ${idx + 1}`}
                      onClick={() => {
                        setOptions((prev) => prev.filter((o) => o.id !== opt.id));
                        setCorrectOptions((prev) => prev.filter((id) => id !== opt.id));
                      }}
                      className="shrink-0 cursor-pointer p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
              })}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
              <Input
                label="Practice Reference Answer (Optional)"
                placeholder="Expected answer for Course Practice Tests (e.g. exact word/value)"
                value={correctAnswerText}
                onChange={(e) => setCorrectAnswerText(e.target.value)}
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Marks, negative marks, and formal Exam Answer Keys remain configured per Exam externally.
              </p>
            </div>
          )}

          <Textarea
            label="Practice Explanation (Shown After Student Practice Test Submit)"
            rows={2}
            placeholder="Optional solution explanation shown during student practice review..."
            value={explanationText}
            onChange={(e) => setExplanationText(e.target.value)}
          />

          {selectedType === QuestionType.CodeEvaluation && (
            <Textarea
              label="Starter Code Snippet"
              rows={4}
              className="font-mono text-xs"
              placeholder="function solve(input) { ... }"
              {...register('codeSnippet')}
            />
          )}
        </form>
      </Modal>

      {/* Category / Subject / Topic Management Modal */}
      <TaxonomyModal
        open={taxonomyModalOpen}
        onClose={() => {
          setTaxonomyModalOpen(false);
          setTaxonomyAssignToForm(false);
        }}
        categories={categories}
        subjects={subjects}
        topics={topics}
        initialTab={taxonomyInitialTab}
        initialCategoryId={taxonomyAssignToForm ? watchedCategoryId : categoryFilter}
        initialSubjectId={taxonomyAssignToForm ? watchedSubjectId : subjectFilter}
        onCategoryCreated={(cat) => {
          if (taxonomyAssignToForm && editorOpen) {
            handleFormCategoryChange(cat.id);
          }
        }}
        onSubjectCreated={(sub) => {
          if (taxonomyAssignToForm && editorOpen) {
            handleFormSubjectChange(sub.id);
          }
        }}
        onTopicCreated={(top) => {
          if (taxonomyAssignToForm && editorOpen) {
            handleFormTopicChange(top.id);
          }
        }}
      />

      {/* CSV Bulk Upload Modal */}
      <CsvBulkImportModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        categories={categories}
        subjects={subjects}
        topics={topics}
        defaultCategoryId={categoryFilter || undefined}
        defaultSubjectId={subjectFilter || undefined}
        defaultTopicId={topicFilter || undefined}
      />

      {/* Delete Question Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Question"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        message="Are you sure you want to archive and deactivate this question?"
      />
    </div>
  );
}
