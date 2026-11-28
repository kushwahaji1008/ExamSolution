import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Lock, Plus, Save, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { questionsApi } from '@/api/questions.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError } from '@/lib/utils';
import { createExamSchema, type CreateExamFormValues } from '@/schemas/exam.schemas';
import {
  ExamStatus,
  ExamType,
  type AutoGenerateExamQuestionsResponse,
  type Exam,
  type ExamCsvImportResponse,
  type ExamSection,
} from '@/types/exam.types';
import type { QuestionDto } from '@/types/question.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { ExamSectionCsvModal } from '@/components/exams/ExamSectionCsvModal';
import { AutoGenerateExamModal } from '@/components/exams/AutoGenerateExamModal';

export function ExamBuilderPage() {
  const { examId } = useParams<{ examId: string }>();
  const isEditing = Boolean(examId);
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<ExamStatus>(ExamStatus.Active);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [sections, setSections] = useState<ExamSection[]>([]);
  const [allowedStudentsText, setAllowedStudentsText] = useState('');
  const [blockedStudentsText, setBlockedStudentsText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSectionId, setPickerSectionId] = useState<string>('');
  const [questionSearch, setQuestionSearch] = useState('');
  const [pickerCategoryId, setPickerCategoryId] = useState('');
  const [pickerSubjectId, setPickerSubjectId] = useState('');
  const [pickerTopicId, setPickerTopicId] = useState('');

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvTargetSectionTitle, setCsvTargetSectionTitle] = useState<string>('Section 1');
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [extraQuestionCache, setExtraQuestionCache] = useState<Record<string, QuestionDto>>({});

  const examQuery = useQuery({
    queryKey: queryKeys.exams.detail(examId ?? ''),
    queryFn: () => examsApi.getById(examId!),
    enabled: isEditing,
  });

  const examQuestionsQuery = useQuery({
    queryKey: ['exams', 'questions', examId],
    queryFn: () => examsApi.getQuestions(examId!),
    enabled: isEditing,
  });

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.all,
    queryFn: coursesApi.getAll,
  });

  const questionsQuery = useQuery({
    queryKey: queryKeys.questions.list(),
    queryFn: () => questionsApi.getAll(),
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

  const categories = categoriesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const subjectNameMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects],
  );
  const topicNameMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t.name])),
    [topics],
  );

  const pickerSubjects = useMemo(
    () =>
      pickerCategoryId
        ? subjects.filter((s) => s.categoryId === pickerCategoryId || !s.categoryId)
        : subjects,
    [subjects, pickerCategoryId],
  );

  const pickerTopics = useMemo(() => {
    if (pickerTopicId || pickerSubjectId) {
      return pickerSubjectId
        ? topics.filter((t) => t.subjectId === pickerSubjectId || !t.subjectId)
        : topics;
    }
    if (pickerCategoryId) {
      const catSubjectIds = new Set(pickerSubjects.map((s) => s.id));
      return topics.filter((t) => catSubjectIds.has(t.subjectId));
    }
    return topics;
  }, [topics, pickerSubjectId, pickerCategoryId, pickerSubjects, pickerTopicId]);

  const {
    register,
    setValue,
    watch,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateExamFormValues>({
    resolver: zodResolver(createExamSchema),
    defaultValues: {
      courseId: '',
      title: '',
      description: '',
      durationMinutes: 60,
      type: ExamType.MCQ,
      totalMarks: 100,
      passingMarks: 40,
      price: 0,
      discountPrice: 0,
      instructionsHtml: '',
      requireProctoring: false,
      preventTabSwitch: true,
      randomizeQuestions: false,
      allowReview: true,
      showResultsImmediately: true,
      enableAutoSubmit: true,
      enableNegativeMarking: false,
      negativeMarkingPercentage: 0.25,
    },
  });

  useEffect(() => {
    if (!examQuery.data) return;
    const ex = examQuery.data;
    setStatus(ex.status);
    setSelectedQuestionIds(ex.questionIds ?? []);
    setSections(ex.sections ?? []);
    setAllowedStudentsText((ex.allowedStudents ?? []).join(', '));
    setBlockedStudentsText((ex.blockedStudents ?? []).join(', '));
    reset({
      courseId: ex.courseId,
      title: ex.title,
      description: ex.description,
      durationMinutes: ex.durationMinutes,
      scheduledStartTime: ex.scheduledStartTime ? ex.scheduledStartTime.slice(0, 16) : '',
      scheduledEndTime: ex.scheduledEndTime ? ex.scheduledEndTime.slice(0, 16) : '',
      type: ex.type,
      totalMarks: ex.totalMarks,
      passingMarks: ex.passingMarks,
      price: ex.price ?? 0,
      discountPrice: ex.discountPrice ?? 0,
      instructionsHtml: ex.instructionsHtml ?? '',
      requireProctoring: ex.settings?.requireProctoring ?? false,
      preventTabSwitch: ex.settings?.preventTabSwitch ?? false,
      randomizeQuestions: ex.settings?.randomizeQuestions ?? false,
      allowReview: ex.settings?.allowReview ?? true,
      showResultsImmediately: ex.settings?.showResultsImmediately ?? false,
      enableAutoSubmit: ex.settings?.enableAutoSubmit ?? true,
      enableNegativeMarking: ex.grading?.enableNegativeMarking ?? false,
      negativeMarkingPercentage: ex.grading?.negativeMarkingPercentage ?? 0.25,
    });
  }, [examQuery.data, reset]);

  const saveMutation = useMutation({
    mutationFn: async (vals: CreateExamFormValues) => {
      const allowedStudents = allowedStudentsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const blockedStudents = blockedStudentsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const settings = {
        randomizeQuestions: vals.randomizeQuestions,
        randomizeSections: false,
        allowReview: vals.allowReview,
        showResultsImmediately: vals.showResultsImmediately,
        requireProctoring: vals.requireProctoring,
        preventTabSwitch: vals.preventTabSwitch,
        enableAutoSubmit: vals.enableAutoSubmit,
        gracePeriodMinutes: 5,
      };
      const grading = {
        enableNegativeMarking: vals.enableNegativeMarking,
        negativeMarkingPercentage: vals.negativeMarkingPercentage,
        sectionalPassMarksEnabled: false,
      };

      const startIso = vals.scheduledStartTime ? new Date(vals.scheduledStartTime).toISOString() : null;
      const endIso = vals.scheduledEndTime ? new Date(vals.scheduledEndTime).toISOString() : null;

      if (isEditing && examQuery.data) {
        const updated: Exam = {
          ...examQuery.data,
          courseId: vals.courseId,
          title: vals.title,
          description: vals.description,
          durationMinutes: vals.durationMinutes,
          scheduledStartTime: startIso,
          scheduledEndTime: endIso,
          type: vals.type,
          status,
          questionIds: selectedQuestionIds,
          sections,
          settings,
          grading,
          instructionsHtml: vals.instructionsHtml || null,
          totalMarks: vals.totalMarks,
          passingMarks: vals.passingMarks,
          price: vals.price,
          discountPrice: vals.discountPrice,
          allowedStudents,
          blockedStudents,
        };
        await examsApi.update(examId!, updated);
        return examId!;
      }

      const createdRes = await examsApi.create({
        courseId: vals.courseId,
        title: vals.title,
        description: vals.description,
        durationMinutes: vals.durationMinutes,
        scheduledStartTime: startIso,
        scheduledEndTime: endIso,
        type: vals.type,
        questionIds: selectedQuestionIds,
        sections,
        settings,
        grading,
        totalMarks: vals.totalMarks,
        passingMarks: vals.passingMarks,
        price: vals.price,
        discountPrice: vals.discountPrice,
        allowedStudents,
        instructionsHtml: vals.instructionsHtml || null,
      });

      const fullCreated = await examsApi.getById(createdRes.exam.examId);
      const persisted: Exam = {
        ...fullCreated,
        status,
        scheduledEndTime: endIso,
        questionIds: selectedQuestionIds,
        sections,
        settings,
        grading,
        instructionsHtml: vals.instructionsHtml || null,
        totalMarks: vals.totalMarks,
        passingMarks: vals.passingMarks,
        price: vals.price,
        discountPrice: vals.discountPrice,
        allowedStudents,
        blockedStudents,
        createdBy: fullCreated.createdBy || user?.userId || '',
      };
      await examsApi.update(createdRes.exam.examId, persisted);
      return createdRes.exam.examId;
    },
    onSuccess: (savedExamId) => {
      toast.success(isEditing ? 'Exam updated' : 'Exam created', `Exam ${savedExamId} saved.`);
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      navigate(`/exams/${savedExamId}`);
    },
    onError: (err) => toast.error('Failed to save exam', extractApiError(err).message),
  });

  const allQuestions = questionsQuery.data ?? [];
  const questionMap = useMemo(() => {
    const map = new Map<string, QuestionDto>();
    allQuestions.forEach((q) => map.set(q.id, q));
    (examQuestionsQuery.data?.questions ?? []).forEach((q) => map.set(q.id, q));
    Object.values(extraQuestionCache).forEach((q) => map.set(q.id, q));
    return map;
  }, [allQuestions, examQuestionsQuery.data, extraQuestionCache]);

  const allAssignedQuestionIds = useMemo(
    () => [
      ...selectedQuestionIds,
      ...sections.flatMap((s) => s.questionIds),
    ],
    [selectedQuestionIds, sections],
  );

  const toggleQuestion = (qId: string) => {
    if (pickerSectionId) {
      setSections((prev) =>
        prev.map((sec) => {
          if (sec.id !== pickerSectionId) return sec;
          const has = sec.questionIds.includes(qId);
          return {
            ...sec,
            questionIds: has
              ? sec.questionIds.filter((id) => id !== qId)
              : [...sec.questionIds, qId],
          };
        }),
      );
      return;
    }

    setSelectedQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId],
    );
  };

  const addSection = () => {
    setSections((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: `Section ${prev.length + 1}`,
        description: '',
        orderIndex: prev.length,
        questionIds: [],
      },
    ]);
  };

  const syncTotalMarksFromQuestions = (
    nextUnsectioned: string[],
    nextSections: ExamSection[],
    extraMap: Record<string, QuestionDto>,
  ) => {
    const ids = new Set<string>([...nextUnsectioned, ...nextSections.flatMap((s) => s.questionIds)]);
    let sum = 0;
    ids.forEach((id) => {
      const q = extraMap[id] ?? questionMap.get(id);
      if (q) sum += Number(q.marks) || 0;
    });
    if (sum > 0) {
      const rounded = Math.max(1, Math.round(sum));
      setValue('totalMarks', rounded, { shouldDirty: true });
      const curPassing = Number(watch('passingMarks')) || 0;
      if (curPassing <= 0 || curPassing > rounded) {
        setValue('passingMarks', Math.max(1, Math.ceil(rounded * 0.4)), { shouldDirty: true });
      }
    }
  };

  const mergeImportedSections = (
    importedSections: Array<{ sectionTitle: string; questionIds: string[]; questions: QuestionDto[] }>,
  ) => {
    const cacheUpdates: Record<string, QuestionDto> = { ...extraQuestionCache };
    importedSections.forEach((sec) => {
      sec.questions.forEach((q) => {
        cacheUpdates[q.id] = q;
      });
    });
    setExtraQuestionCache(cacheUpdates);

    const nextSections = [...sections];
    importedSections.forEach((incoming) => {
      const idx = nextSections.findIndex(
        (s) => s.title.trim().toLowerCase() === incoming.sectionTitle.trim().toLowerCase(),
      );
      if (idx >= 0) {
        const merged = Array.from(new Set([...nextSections[idx].questionIds, ...incoming.questionIds]));
        nextSections[idx] = { ...nextSections[idx], questionIds: merged };
      } else {
        nextSections.push({
          id: crypto.randomUUID(),
          title: incoming.sectionTitle.trim() || `Section ${nextSections.length + 1}`,
          description: '',
          orderIndex: nextSections.length,
          questionIds: [...incoming.questionIds],
        });
      }
    });

    setSections(nextSections);
    syncTotalMarksFromQuestions(selectedQuestionIds, nextSections, cacheUpdates);
  };

  const handleExamCsvImported = (res: ExamCsvImportResponse) => {
    if (res.sections.length > 0) {
      mergeImportedSections(res.sections);
    }
  };

  const handleAutoGenerated = (res: AutoGenerateExamQuestionsResponse) => {
    if (res.sections.length > 0) {
      mergeImportedSections(res.sections);
    }
  };

  if (isEditing && examQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: 'Exams', to: '/exams' },
          ...(isEditing ? [{ label: examId!, to: `/exams/${examId}` }, { label: 'Edit' }] : [{ label: 'New Exam' }]),
        ]}
        title={isEditing ? `Edit Exam (${examId})` : 'Create New Exam'}
        description="Configure exam timing, question selection, grading rules, and proctoring policies."
        actions={
          <Button
            type="submit"
            form="exam-builder-form"
            isLoading={saveMutation.isPending}
            leftIcon={<Save className="h-4 w-4" />}
          >
            {isEditing ? 'Save Changes' : 'Save & Publish Config'}
          </Button>
        }
      />

      <form
        id="exam-builder-form"
        onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="General Information" />
            <CardBody className="space-y-4">
              <Input
                label="Exam Title"
                placeholder="e.g. Midterm Assessment: Algorithms"
                error={errors.title?.message}
                {...register('title')}
              />
              <Textarea
                label="Description"
                rows={3}
                placeholder="Overview of exam topics..."
                {...register('description')}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Linked Course (Optional)"
                  placeholder="Standalone Exam"
                  options={(coursesQuery.data ?? []).map((c) => ({
                    label: `${c.courseId} — ${c.title}`,
                    value: c.courseId,
                  }))}
                  {...register('courseId')}
                />
                <Select
                  label="Exam Type"
                  options={[
                    { label: 'MCQ', value: ExamType.MCQ },
                    { label: 'Subjective', value: ExamType.Subjective },
                    { label: 'Mixed', value: ExamType.Mixed },
                    { label: 'Code Evaluation', value: ExamType.CodeEvaluation },
                  ]}
                  {...register('type', { valueAsNumber: true })}
                />
                <Select
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(Number(e.target.value) as ExamStatus)}
                  options={[
                    { label: 'Draft', value: ExamStatus.Draft },
                    { label: 'Published', value: ExamStatus.Published },
                    { label: 'Scheduled', value: ExamStatus.Scheduled },
                    { label: 'Active (Open to Students)', value: ExamStatus.Active },
                    { label: 'Completed', value: ExamStatus.Completed },
                    { label: 'Archived', value: ExamStatus.Archived },
                  ]}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Duration (Minutes)"
                  type="number"
                  min={1}
                  error={errors.durationMinutes?.message}
                  {...register('durationMinutes')}
                />
                <Input
                  label="Total Marks"
                  type="number"
                  min={1}
                  error={errors.totalMarks?.message}
                  {...register('totalMarks')}
                />
                <Input
                  label="Passing Marks"
                  type="number"
                  min={0}
                  error={errors.passingMarks?.message}
                  {...register('passingMarks')}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Exam Fee (Coins, 0 = Free)"
                  type="number"
                  min={0}
                  error={errors.price?.message}
                  {...register('price')}
                />
                <Input
                  label="Discounted Fee (Coins, Optional)"
                  type="number"
                  min={0}
                  error={errors.discountPrice?.message}
                  {...register('discountPrice')}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Scheduled Start (Optional)"
                  type="datetime-local"
                  {...register('scheduledStartTime')}
                />
                <Input
                  label="Scheduled End (Optional)"
                  type="datetime-local"
                  {...register('scheduledEndTime')}
                />
              </div>
              <Textarea
                label="Candidate Instructions"
                rows={3}
                placeholder="Instructions shown before and during the exam..."
                {...register('instructionsHtml')}
              />
            </CardBody>
          </Card>

          {/* Question Assignment & Section-wise Builder */}
          <Card>
            <CardHeader
              title="Exam Questions & Sections"
              description={`${allAssignedQuestionIds.length} total question(s) across ${sections.length} section(s)`}
              action={
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setCsvTargetSectionTitle(sections[0]?.title || 'Section 1');
                      setCsvModalOpen(true);
                    }}
                    leftIcon={<Upload className="h-3.5 w-3.5" />}
                  >
                    Upload Exam CSV
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setAutoModalOpen(true)}
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  >
                    Auto-Generate
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => {
                      setPickerSectionId('');
                      setPickerOpen(true);
                    }}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Pick from Bank
                  </Button>
                </div>
              }
            />
            <CardBody className="space-y-5">
              {/* Sections (with section-wise CSV upload + per-section question list) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Sections ({sections.length})
                  </p>
                  <Button type="button" size="xs" variant="outline" onClick={addSection}>
                    + Add Section
                  </Button>
                </div>

                {sections.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No sections yet. Click &ldquo;+ Add Section&rdquo;, upload a section-wise CSV, or click &ldquo;Auto-Generate&rdquo; by Subject/Topic.
                  </p>
                ) : (
                  sections.map((sec, idx) => {
                    const secMarks = sec.questionIds.reduce(
                      (acc, qId) => acc + (questionMap.get(qId)?.marks ?? 0),
                      0,
                    );
                    return (
                      <div
                        key={sec.id}
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              S{idx + 1}
                            </span>
                            <Input
                              value={sec.title}
                              onChange={(e) =>
                                setSections((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)),
                                )
                              }
                              placeholder="Section title"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="neutral">
                              {sec.questionIds.length} Qs · {secMarks}m
                            </Badge>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                setCsvTargetSectionTitle(sec.title || `Section ${idx + 1}`);
                                setCsvModalOpen(true);
                              }}
                              leftIcon={<Upload className="h-3 w-3" />}
                            >
                              CSV
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                setPickerSectionId(sec.id);
                                setPickerOpen(true);
                              }}
                              leftIcon={<Plus className="h-3 w-3" />}
                            >
                              Bank
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              aria-label="Delete section"
                              onClick={() =>
                                setSections((prev) => prev.filter((_, i) => i !== idx))
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          </div>
                        </div>

                        {sec.questionIds.length === 0 ? (
                          <p className="px-3.5 py-3 text-xs text-slate-400">
                            No questions in this section yet. Click CSV or Bank above.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {sec.questionIds.map((qId, qIdx) => {
                              const q = questionMap.get(qId);
                              return (
                                <div
                                  key={qId}
                                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono font-semibold text-indigo-600">
                                        #{qIdx + 1}
                                      </span>
                                      <span className="font-medium text-slate-900 dark:text-white">
                                        {q ? q.questionText : qId}
                                      </span>
                                      {q?.isExamExclusive && (
                                        <Badge variant="info">
                                          <Lock className="h-2.5 w-2.5" />
                                          Exam-Only
                                        </Badge>
                                      )}
                                      {q && <Badge variant="neutral">{q.marks}m</Badge>}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSections((prev) =>
                                        prev.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                questionIds: s.questionIds.filter((id) => id !== qId),
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                    className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                                    aria-label="Remove question from section"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* General / Unsectioned Questions */}
              {selectedQuestionIds.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Unsectioned Exam Questions ({selectedQuestionIds.length})
                  </p>
                  {selectedQuestionIds.map((qId, idx) => {
                    const q = questionMap.get(qId);
                    return (
                      <div
                        key={qId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <span className="mr-2 font-mono text-xs font-semibold text-indigo-600">
                            #{idx + 1}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {q ? q.questionText : qId}
                          </span>
                          {q && (
                            <span className="ml-2 text-xs text-slate-400">
                              ({q.marks} marks
                              {q.categoryId || q.subjectId || q.topicId
                                ? ` · ${[
                                    categoryNameMap.get(q.categoryId ?? ''),
                                    subjectNameMap.get(q.subjectId ?? ''),
                                    topicNameMap.get(q.topicId ?? ''),
                                  ]
                                    .filter(Boolean)
                                    .join(' / ')}`
                                : ''}
                              )
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQuestionIds((prev) => prev.filter((id) => id !== qId))
                          }
                          className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                          aria-label="Remove question"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Settings & Access Control */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Proctoring & Delivery Rules" />
            <CardBody className="space-y-3">
              <Checkbox
                label="Require AI / Webcam Proctoring"
                description="Automatically starts ProctoringService session."
                {...register('requireProctoring')}
              />
              <Checkbox
                label="Detect & Flag Tab Switches"
                description="Logs visibility changes as violations."
                {...register('preventTabSwitch')}
              />
              <Checkbox label="Randomize Questions" {...register('randomizeQuestions')} />
              <Checkbox label="Allow Mark for Review" {...register('allowReview')} />
              <Checkbox label="Auto-Submit on Timeout" {...register('enableAutoSubmit')} />
              <Checkbox label="Show Results Immediately" {...register('showResultsImmediately')} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Grading & Access" />
            <CardBody className="space-y-4">
              <Checkbox label="Enable Negative Marking" {...register('enableNegativeMarking')} />
              <Input
                label="Negative Marking Factor (0–1)"
                type="number"
                step="0.05"
                min={0}
                max={1}
                {...register('negativeMarkingPercentage')}
              />
              <Textarea
                label="Allowed Student IDs (comma-separated)"
                rows={2}
                placeholder="Leave empty for all students"
                value={allowedStudentsText}
                onChange={(e) => setAllowedStudentsText(e.target.value)}
              />
              <Textarea
                label="Blocked Student IDs (comma-separated)"
                rows={2}
                placeholder="Optional blocked User IDs"
                value={blockedStudentsText}
                onChange={(e) => setBlockedStudentsText(e.target.value)}
              />
            </CardBody>
          </Card>
        </div>
      </form>

      {/* Question Picker Modal */}
      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={
          pickerSectionId
            ? `Pick Bank Questions → ${sections.find((s) => s.id === pickerSectionId)?.title ?? 'Section'}`
            : 'Select Questions from Question Bank'
        }
        size="lg"
        footer={
          <Button onClick={() => setPickerOpen(false)}>
            Done ({allAssignedQuestionIds.length} total assigned)
          </Button>
        }
      >
        <div className="space-y-3">
          {sections.length > 0 && (
            <Select
              label="Target Destination"
              placeholder="General / Unsectioned Questions"
              value={pickerSectionId}
              onChange={(e) => setPickerSectionId(e.target.value)}
              options={sections.map((s, i) => ({
                label: `Section ${i + 1}: ${s.title}`,
                value: s.id,
              }))}
            />
          )}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Input
              placeholder="Search question text..."
              value={questionSearch}
              onChange={(e) => setQuestionSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              placeholder="All Categories"
              value={pickerCategoryId}
              onChange={(e) => {
                const nextCat = e.target.value;
                setPickerCategoryId(nextCat);
                const curSub = subjects.find((s) => s.id === pickerSubjectId);
                if (nextCat && curSub && curSub.categoryId !== nextCat) {
                  setPickerSubjectId('');
                  setPickerTopicId('');
                }
              }}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
            <Select
              placeholder="All Subjects"
              value={pickerSubjectId}
              onChange={(e) => {
                const nextSub = e.target.value;
                setPickerSubjectId(nextSub);
                const subObj = subjects.find((s) => s.id === nextSub);
                if (subObj?.categoryId && !pickerCategoryId) {
                  setPickerCategoryId(subObj.categoryId);
                }
                const curTopic = topics.find((t) => t.id === pickerTopicId);
                if (nextSub && curTopic && curTopic.subjectId !== nextSub) {
                  setPickerTopicId('');
                }
              }}
              options={pickerSubjects.map((s) => ({ label: s.name, value: s.id }))}
            />
            <Select
              placeholder="All Topics"
              value={pickerTopicId}
              onChange={(e) => setPickerTopicId(e.target.value)}
              options={pickerTopics.map((t) => ({ label: t.name, value: t.id }))}
            />
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {allQuestions
              .filter((q) => {
                if (pickerCategoryId && q.categoryId !== pickerCategoryId) return false;
                if (pickerSubjectId && q.subjectId !== pickerSubjectId) return false;
                if (pickerTopicId && q.topicId !== pickerTopicId) return false;
                const s = questionSearch.trim().toLowerCase();
                if (!s) return true;
                return q.questionText.toLowerCase().includes(s);
              })
              .map((q) => {
                const activeIds = pickerSectionId
                  ? (sections.find((s) => s.id === pickerSectionId)?.questionIds ?? [])
                  : selectedQuestionIds;
                const checked = activeIds.includes(q.id);
                const taxonomyPath = [
                  categoryNameMap.get(q.categoryId ?? ''),
                  subjectNameMap.get(q.subjectId ?? ''),
                  topicNameMap.get(q.topicId ?? ''),
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => toggleQuestion(q.id)}
                    className={
                      checked
                        ? 'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-indigo-600 bg-indigo-50/70 p-3 text-left dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50'
                    }
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {q.questionText}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <Badge variant="neutral">{q.marks} marks</Badge>
                        <span>{q.difficultyId || 'Standard'}</span>
                        {taxonomyPath && <span>· {taxonomyPath}</span>}
                      </div>
                    </div>
                    {checked && <Check className="h-5 w-5 shrink-0 text-indigo-600" />}
                  </button>
                );
              })}
          </div>
        </div>
      </Modal>

      <ExamSectionCsvModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        examId={isEditing ? examId : undefined}
        defaultSectionTitle={csvTargetSectionTitle}
        existingSectionTitles={sections.map((s) => s.title)}
        onImported={handleExamCsvImported}
      />

      <AutoGenerateExamModal
        open={autoModalOpen}
        onClose={() => setAutoModalOpen(false)}
        mode="builder"
        onQuestionsGenerated={handleAutoGenerated}
      />
    </div>
  );
}
