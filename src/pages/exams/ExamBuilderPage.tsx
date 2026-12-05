import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { questionsApi } from '@/api/questions.api';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError } from '@/lib/utils';
import { formatQuestionDisplayId } from '@/lib/examDisplayIds';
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
import { ThumbnailField } from '@/components/ui/ThumbnailField';

function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const tzOffsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function toUtcIsoOrNull(localValue?: string | null): string | null {
  if (!localValue || !localValue.trim()) return null;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function ExamBuilderPage() {
  const { examId } = useParams<{ examId: string }>();
  const [searchParams] = useSearchParams();
  const initialCourseId = searchParams.get('courseId') ?? '';
  const initialSeriesId = searchParams.get('seriesId') ?? '';
  const isEditing = Boolean(examId);
  const navigate = useNavigate();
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
  const [submitErrorBanner, setSubmitErrorBanner] = useState<string | null>(null);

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
      courseId: initialCourseId,
      title: '',
      description: '',
      thumbnailUrl: '',
      durationMinutes: 60,
      scheduledStartTime: '',
      scheduledEndTime: '',
      type: ExamType.MCQ,
      defaultMarksPerQuestion: 1,
      defaultNegativeMarksPerQuestion: 0,
      totalMarks: 0,
      passingMarks: 0,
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
    const defMarks = ex.defaultMarksPerQuestion ?? 1;
    const defNeg = ex.defaultNegativeMarksPerQuestion ?? 0;
    setStatus(ex.status);
    setSelectedQuestionIds(ex.questionIds ?? []);
    setSections(
      (ex.sections ?? []).map((sec, idx) => ({
        ...sec,
        orderIndex: sec.orderIndex ?? idx,
        marksPerQuestion: sec.marksPerQuestion ?? defMarks,
        negativeMarksPerQuestion: sec.negativeMarksPerQuestion ?? defNeg,
      })),
    );
    setAllowedStudentsText((ex.allowedStudents ?? []).join(', '));
    setBlockedStudentsText((ex.blockedStudents ?? []).join(', '));
    reset({
      courseId: ex.courseId,
      title: ex.title,
      description: ex.description,
      thumbnailUrl: ex.thumbnailUrl ?? '',
      durationMinutes: ex.durationMinutes,
      scheduledStartTime: toDateTimeLocalValue(ex.scheduledStartTime),
      scheduledEndTime: toDateTimeLocalValue(ex.scheduledEndTime),
      type: ex.type,
      defaultMarksPerQuestion: defMarks,
      defaultNegativeMarksPerQuestion: defNeg,
      totalMarks: ex.totalMarks,
      passingMarks: ex.passingMarks,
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

  const allQuestions = questionsQuery.data ?? [];
  const questionMap = useMemo(() => {
    const map = new Map<string, QuestionDto>();
    allQuestions.forEach((q) => map.set(q.id, q));
    (examQuestionsQuery.data?.questions ?? []).forEach((q) => map.set(q.id, q));
    Object.values(extraQuestionCache).forEach((q) => map.set(q.id, q));
    return map;
  }, [allQuestions, examQuestionsQuery.data, extraQuestionCache]);

  const allAssignedQuestionIds = useMemo(
    () => Array.from(new Set([...selectedQuestionIds, ...sections.flatMap((s) => s.questionIds)])),
    [selectedQuestionIds, sections],
  );

  const displayQuestionIdMap = useMemo(() => {
    const map = new Map<string, string>();
    const seen = new Set<string>();
    let seq = 0;
    const examPrefixId = examId || examQuery.data?.examId || 'EXM-000000';

    sections.forEach((sec) => {
      sec.questionIds.forEach((id) => {
        if (id && !seen.has(id)) {
          seen.add(id);
          seq += 1;
          map.set(id, questionMap.get(id)?.displayQuestionId || formatQuestionDisplayId(examPrefixId, seq));
        }
      });
    });

    selectedQuestionIds.forEach((id) => {
      if (id && !seen.has(id)) {
        seen.add(id);
        seq += 1;
        map.set(id, questionMap.get(id)?.displayQuestionId || formatQuestionDisplayId(examPrefixId, seq));
      }
    });

    return map;
  }, [sections, selectedQuestionIds, examId, examQuery.data?.examId, questionMap]);

  const watchedDefaultMarks = Number(watch('defaultMarksPerQuestion')) || 1;
  const watchedDefaultNeg = Number(watch('defaultNegativeMarksPerQuestion')) || 0;

  const computedQuestionMarks = useMemo(() => {
    const assigned = new Set<string>();
    let sum = 0;
    sections.forEach((sec) => {
      const m = Number(sec.marksPerQuestion) > 0 ? Number(sec.marksPerQuestion) : watchedDefaultMarks;
      sec.questionIds.forEach((id) => {
        if (!assigned.has(id)) {
          assigned.add(id);
          sum += m;
        }
      });
    });
    selectedQuestionIds.forEach((id) => {
      if (!assigned.has(id)) {
        assigned.add(id);
        sum += watchedDefaultMarks;
      }
    });
    return Number(sum.toFixed(2));
  }, [sections, selectedQuestionIds, watchedDefaultMarks]);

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

      const fallbackMarks = Number(vals.defaultMarksPerQuestion) > 0 ? Number(vals.defaultMarksPerQuestion) : 1;
      const fallbackNeg = Number(vals.defaultNegativeMarksPerQuestion) >= 0 ? Number(vals.defaultNegativeMarksPerQuestion) : 0;

      const normalizedSections = sections.map((sec, idx) => ({
        ...sec,
        id: sec.id || crypto.randomUUID(),
        title: sec.title.trim() || `Section ${idx + 1}`,
        description: sec.description ?? '',
        orderIndex: idx,
        marksPerQuestion: Number(sec.marksPerQuestion) > 0 ? Number(sec.marksPerQuestion) : fallbackMarks,
        negativeMarksPerQuestion:
          Number(sec.negativeMarksPerQuestion) >= 0 ? Number(sec.negativeMarksPerQuestion) : fallbackNeg,
        questionIds: Array.from(new Set(sec.questionIds.filter(Boolean))),
      }));

      const sectionAssigned = new Set(normalizedSections.flatMap((s) => s.questionIds));
      const computedSectionMarks = normalizedSections.reduce(
        (acc, s) => acc + s.questionIds.length * (s.marksPerQuestion ?? fallbackMarks),
        0,
      );
      const unsectionedCount = selectedQuestionIds.filter((id) => !sectionAssigned.has(id)).length;
      const computedTotalMarks = Number((computedSectionMarks + unsectionedCount * fallbackMarks).toFixed(2));
      const finalTotalMarks = computedTotalMarks > 0 ? computedTotalMarks : vals.totalMarks;
      const anyNegative =
        vals.enableNegativeMarking ||
        normalizedSections.some((s) => (s.negativeMarksPerQuestion ?? 0) > 0) ||
        fallbackNeg > 0;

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
        enableNegativeMarking: anyNegative,
        negativeMarkingPercentage: vals.negativeMarkingPercentage,
        sectionalPassMarksEnabled: false,
      };

      const startIso = toUtcIsoOrNull(vals.scheduledStartTime);
      const endIso = toUtcIsoOrNull(vals.scheduledEndTime);

      if (isEditing && examQuery.data) {
        const updated: Exam = {
          ...examQuery.data,
          courseId: vals.courseId,
          title: vals.title.trim(),
          description: vals.description,
          thumbnailUrl: vals.thumbnailUrl?.trim() ?? '',
          durationMinutes: vals.durationMinutes,
          scheduledStartTime: startIso,
          scheduledEndTime: endIso,
          type: vals.type,
          status,
          questionIds: selectedQuestionIds,
          sections: normalizedSections,
          settings,
          grading,
          instructionsHtml: vals.instructionsHtml || null,
          defaultMarksPerQuestion: fallbackMarks,
          defaultNegativeMarksPerQuestion: fallbackNeg,
          totalMarks: finalTotalMarks,
          passingMarks: vals.passingMarks,
          allowedStudents,
          blockedStudents,
        };
        await examsApi.update(examId!, updated);
        return examId!;
      }

      // Create inside strict ExamSeries container when seriesId is scoped, or standalone/course exam otherwise
      if (initialSeriesId) {
        const createdSeriesRes = await examsApi.createExamInsideSeries(initialSeriesId, {
          courseId: '',
          examSeriesId: initialSeriesId,
          title: vals.title.trim(),
          description: vals.description,
          thumbnailUrl: vals.thumbnailUrl?.trim() ?? '',
          durationMinutes: vals.durationMinutes,
          scheduledStartTime: startIso,
          scheduledEndTime: endIso,
          type: vals.type,
          status,
          questionIds: selectedQuestionIds,
          sections: normalizedSections,
          settings,
          grading,
          defaultMarksPerQuestion: fallbackMarks,
          defaultNegativeMarksPerQuestion: fallbackNeg,
          totalMarks: finalTotalMarks,
          passingMarks: vals.passingMarks,
          allowedStudents,
          blockedStudents,
          instructionsHtml: vals.instructionsHtml || null,
        });
        return createdSeriesRes.exam.examId;
      }

      // Single atomic request creates the complete exam with sections & section-level scoring
      const createdRes = await examsApi.create({
        courseId: vals.courseId,
        title: vals.title.trim(),
        description: vals.description,
        thumbnailUrl: vals.thumbnailUrl?.trim() ?? '',
        durationMinutes: vals.durationMinutes,
        scheduledStartTime: startIso,
        scheduledEndTime: endIso,
        type: vals.type,
        status,
        questionIds: selectedQuestionIds,
        sections: normalizedSections,
        settings,
        grading,
        defaultMarksPerQuestion: fallbackMarks,
        defaultNegativeMarksPerQuestion: fallbackNeg,
        totalMarks: finalTotalMarks,
        passingMarks: vals.passingMarks,
        allowedStudents,
        blockedStudents,
        instructionsHtml: vals.instructionsHtml || null,
      });

      return createdRes.exam.examId;
    },
    onSuccess: (savedExamId) => {
      setSubmitErrorBanner(null);
      toast.success(isEditing ? 'Exam updated' : 'Exam created', `Exam ${savedExamId} saved.`);
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      navigate(`/exams/${savedExamId}`);
    },
    onError: (err) => {
      const msg = extractApiError(err, 'Failed to save exam.').message;
      setSubmitErrorBanner(msg);
      toast.error('Failed to save exam', msg);
    },
  });

  const handleValidSubmit = (vals: CreateExamFormValues) => {
    setSubmitErrorBanner(null);
    saveMutation.mutate(vals);
  };

  const handleInvalidSubmit = (fieldErrors: FieldErrors<CreateExamFormValues>) => {
    const messages = Object.values(fieldErrors)
      .map((err) => err?.message)
      .filter((m): m is string => Boolean(m));
    const summary = messages[0] ?? 'Please review highlighted fields before saving.';
    setSubmitErrorBanner(messages.join(' · ') || summary);
    toast.error('Cannot save exam yet', summary);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const syncTotalMarksFromQuestions = (
    nextUnsectioned: string[],
    nextSections: ExamSection[],
  ) => {
    const defMarks = Number(watch('defaultMarksPerQuestion')) || 1;
    const assigned = new Set<string>();
    let sum = 0;
    nextSections.forEach((sec) => {
      const m = Number(sec.marksPerQuestion) > 0 ? Number(sec.marksPerQuestion) : defMarks;
      sec.questionIds.forEach((id) => {
        if (!assigned.has(id)) {
          assigned.add(id);
          sum += m;
        }
      });
    });
    nextUnsectioned.forEach((id) => {
      if (!assigned.has(id)) {
        assigned.add(id);
        sum += defMarks;
      }
    });
    const rounded = Number(sum.toFixed(2));
    if (rounded > 0) {
      setValue('totalMarks', rounded, { shouldDirty: true, shouldValidate: true });
      const curPassing = Number(watch('passingMarks')) || 0;
      if (curPassing <= 0 || curPassing > rounded) {
        setValue('passingMarks', Number((rounded * 0.4).toFixed(2)), {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    }
  };

  const toggleQuestion = (qId: string) => {
    if (pickerSectionId) {
      const nextSections = sections.map((sec) => {
        if (sec.id !== pickerSectionId) return sec;
        const has = sec.questionIds.includes(qId);
        return {
          ...sec,
          questionIds: has
            ? sec.questionIds.filter((id) => id !== qId)
            : [...sec.questionIds, qId],
        };
      });
      setSections(nextSections);
      syncTotalMarksFromQuestions(selectedQuestionIds, nextSections);
      return;
    }

    const nextUnsectioned = selectedQuestionIds.includes(qId)
      ? selectedQuestionIds.filter((id) => id !== qId)
      : [...selectedQuestionIds, qId];
    setSelectedQuestionIds(nextUnsectioned);
    syncTotalMarksFromQuestions(nextUnsectioned, sections);
  };

  const addSection = () => {
    const defMarks = Number(watch('defaultMarksPerQuestion')) || 1;
    const defNeg = Number(watch('defaultNegativeMarksPerQuestion')) || 0;
    setSections((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: `Section ${prev.length + 1}`,
        description: '',
        orderIndex: prev.length,
        marksPerQuestion: defMarks,
        negativeMarksPerQuestion: defNeg,
        questionIds: [],
      },
    ]);
  };

  const moveSection = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setSections(next.map((s, i) => ({ ...s, orderIndex: i })));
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
          marksPerQuestion: watchedDefaultMarks,
          negativeMarksPerQuestion: watchedDefaultNeg,
          questionIds: [...incoming.questionIds],
        });
      }
    });

    setSections(nextSections);
    syncTotalMarksFromQuestions(selectedQuestionIds, nextSections);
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
        description="Configure exam details, upload section CSVs, auto-select random Question Bank questions, or set fees and proctoring policies."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to={isEditing ? `/exams/${examId}` : '/exams'}>
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button
              type="submit"
              form="exam-builder-form"
              isLoading={saveMutation.isPending}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {isEditing ? 'Save Changes' : 'Create Exam'}
            </Button>
          </div>
        }
      />

      {submitErrorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <div>
            <p className="font-semibold">Unable to save exam</p>
            <p className="mt-0.5 text-xs">{submitErrorBanner}</p>
          </div>
        </div>
      )}

      <form
        id="exam-builder-form"
        noValidate
        onSubmit={handleSubmit(handleValidSubmit, handleInvalidSubmit)}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="General Information" />
            <CardBody className="space-y-4">
              <Input
                label="Exam Title*"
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
              <ThumbnailField
                label="Exam Thumbnail (Optional — default image used if omitted)"
                kind="exam"
                value={watch('thumbnailUrl')}
                onChange={(url) => setValue('thumbnailUrl', url, { shouldDirty: true })}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {initialSeriesId ? (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:border-indigo-800/50 dark:bg-indigo-950/40 dark:text-indigo-200">
                    Contained exclusively in Series <strong>{initialSeriesId}</strong>
                  </div>
                ) : (
                  <Select
                    label="Linked Course (Optional)"
                    placeholder="Standalone Exam"
                    options={(coursesQuery.data ?? []).map((c) => ({
                      label: `${c.courseId} — ${c.title}`,
                      value: c.courseId,
                    }))}
                    {...register('courseId')}
                  />
                )}
                <Select
                  label="Exam Type"
                  value={watch('type')}
                  onChange={(e) =>
                    setValue('type', Number(e.target.value) as ExamType, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  error={errors.type?.message}
                  options={[
                    { label: 'MCQ', value: ExamType.MCQ },
                    { label: 'Subjective', value: ExamType.Subjective },
                    { label: 'Mixed', value: ExamType.Mixed },
                    { label: 'Code Evaluation', value: ExamType.CodeEvaluation },
                  ]}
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
                <div>
                  <Input
                    label="Total Marks"
                    type="number"
                    step="0.25"
                    min={0}
                    error={errors.totalMarks?.message}
                    {...register('totalMarks')}
                  />
                  {computedQuestionMarks > 0 && computedQuestionMarks !== Number(watch('totalMarks')) && (
                    <button
                      type="button"
                      onClick={() => syncTotalMarksFromQuestions(selectedQuestionIds, sections)}
                      className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Sync to {computedQuestionMarks} marks from sections
                    </button>
                  )}
                </div>
                <Input
                  label="Passing Marks"
                  type="number"
                  step="0.25"
                  min={0}
                  error={errors.passingMarks?.message}
                  {...register('passingMarks')}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Default Marks per Question"
                  type="number"
                  step="0.25"
                  min={0.01}
                  error={errors.defaultMarksPerQuestion?.message}
                  {...register('defaultMarksPerQuestion')}
                />
                <Input
                  label="Default Negative Marks per Wrong Answer"
                  type="number"
                  step="0.25"
                  min={0}
                  error={errors.defaultNegativeMarksPerQuestion?.message}
                  {...register('defaultNegativeMarksPerQuestion')}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Scheduled Start (Optional)"
                  type="datetime-local"
                  error={errors.scheduledStartTime?.message}
                  {...register('scheduledStartTime')}
                />
                <Input
                  label="Scheduled End (Optional)"
                  type="datetime-local"
                  error={errors.scheduledEndTime?.message}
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
              description={`${allAssignedQuestionIds.length} total question(s) across ${sections.length} section(s)${computedQuestionMarks > 0 ? ` · ${computedQuestionMarks} total marks` : ''}`}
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
              {/* Sections */}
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
                    const mpq =
                      Number(sec.marksPerQuestion) > 0
                        ? Number(sec.marksPerQuestion)
                        : watchedDefaultMarks;
                    const negM =
                      Number(sec.negativeMarksPerQuestion) >= 0
                        ? Number(sec.negativeMarksPerQuestion)
                        : watchedDefaultNeg;
                    const secMarks = Number((sec.questionIds.length * mpq).toFixed(2));
                    return (
                      <div
                        key={sec.id}
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                      >
                        <div className="space-y-2.5 bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
                          <div className="flex flex-wrap items-center justify-between gap-2">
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
                                onBlur={() =>
                                  setSections((prev) =>
                                    prev.map((s, i) =>
                                      i === idx && !s.title.trim()
                                        ? { ...s, title: `Section ${idx + 1}` }
                                        : s,
                                    ),
                                  )
                                }
                                placeholder={`Section ${idx + 1}`}
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="neutral">
                                {sec.questionIds.length} Qs · +{mpq}m / -{negM}m · {secMarks}m total
                              </Badge>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                disabled={idx === 0}
                                onClick={() => moveSection(idx, -1)}
                                aria-label="Move section up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                disabled={idx === sections.length - 1}
                                onClick={() => moveSection(idx, 1)}
                                aria-label="Move section down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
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
                                onClick={() => {
                                  const next = sections.filter((_, i) => i !== idx);
                                  setSections(next);
                                  syncTotalMarksFromQuestions(selectedQuestionIds, next);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:max-w-md sm:grid-cols-2">
                            <Input
                              label="Marks / Question"
                              type="number"
                              step="0.25"
                              min={0.01}
                              value={sec.marksPerQuestion ?? watchedDefaultMarks}
                              onChange={(e) => {
                                const val = Math.max(0.01, Number(e.target.value) || 1);
                                const next = sections.map((s, i) =>
                                  i === idx ? { ...s, marksPerQuestion: val } : s,
                                );
                                setSections(next);
                                syncTotalMarksFromQuestions(selectedQuestionIds, next);
                              }}
                            />
                            <Input
                              label="Negative Marks / Wrong"
                              type="number"
                              step="0.25"
                              min={0}
                              value={sec.negativeMarksPerQuestion ?? watchedDefaultNeg}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setSections((prev) =>
                                  prev.map((s, i) =>
                                    i === idx ? { ...s, negativeMarksPerQuestion: val } : s,
                                  ),
                                );
                              }}
                            />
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
                              const displayQId =
                                q?.displayQuestionId ||
                                displayQuestionIdMap.get(qId) ||
                                formatQuestionDisplayId(examId || 'EXM-000000', qIdx + 1);
                              return (
                                <div
                                  key={qId}
                                  className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono font-semibold text-indigo-600">
                                        Q{qIdx + 1} · #{displayQId}
                                      </span>
                                      <span className="min-w-0 break-words font-medium text-slate-900 dark:text-white">
                                        {q ? q.questionText : `Question #${displayQId}`}
                                      </span>
                                      {q?.isExamExclusive && (
                                        <Badge variant="info">
                                          <Lock className="h-2.5 w-2.5" />
                                          Exam-Only
                                        </Badge>
                                      )}
                                      <Badge variant="neutral">+{mpq}m</Badge>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = sections.map((s) =>
                                        s.id === sec.id
                                          ? {
                                              ...s,
                                              questionIds: s.questionIds.filter((id) => id !== qId),
                                            }
                                          : s,
                                      );
                                      setSections(next);
                                      syncTotalMarksFromQuestions(selectedQuestionIds, next);
                                    }}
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
                    const displayQId =
                      q?.displayQuestionId ||
                      displayQuestionIdMap.get(qId) ||
                      formatQuestionDisplayId(examId || 'EXM-000000', idx + 1);
                    return (
                      <div
                        key={qId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <span className="mr-2 font-mono text-xs font-semibold text-indigo-600">
                            #{displayQId}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {q ? q.questionText : `Question #${displayQId}`}
                          </span>
                          {q && (q.categoryId || q.subjectId || q.topicId) && (
                            <span className="ml-2 text-xs text-slate-400">
                              (
                              {[
                                categoryNameMap.get(q.categoryId ?? ''),
                                subjectNameMap.get(q.subjectId ?? ''),
                                topicNameMap.get(q.topicId ?? ''),
                              ]
                                .filter(Boolean)
                                .join(' / ')}
                              )
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = selectedQuestionIds.filter((id) => id !== qId);
                            setSelectedQuestionIds(next);
                            syncTotalMarksFromQuestions(next, sections);
                          }}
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

        {/* Settings, Access Control & Save Bar */}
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
                error={errors.negativeMarkingPercentage?.message}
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

          <Card>
            <CardHeader title="Publish & Save" />
            <CardBody className="space-y-3">
              <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                <div className="flex justify-between">
                  <span>Questions Assigned</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {allAssignedQuestionIds.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Sections</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {sections.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Target Status</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {ExamStatus[status] ?? 'Active'}
                  </span>
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                isLoading={saveMutation.isPending}
                leftIcon={<Save className="h-4 w-4" />}
              >
                {isEditing ? 'Save Changes' : 'Create Exam'}
              </Button>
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
