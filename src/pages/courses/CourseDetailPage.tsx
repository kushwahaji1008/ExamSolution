import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  Edit3,
  Eye,
  FileText,
  Globe,
  Link2,
  Lock,
  PlayCircle,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { storageApi } from '@/api/storage.api';
import { studyApi } from '@/api/study.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useStudySessionTracker } from '@/hooks/useStudySessionTracker';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, formatDate, formatDurationSeconds, isAdminRole, isStaffRole } from '@/lib/utils';
import { getExamScheduleState } from '@/lib/examDisplayIds';
import {
  createCurriculumItemSchema,
  createSectionSchema,
  type CreateCurriculumItemFormValues,
  type CreateSectionFormValues,
} from '@/schemas/course.schemas';
import { CourseLevel, CourseStatus, CurriculumType, type MediaAccessResponse } from '@/types/course.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProtectedMediaViewerModal } from '@/components/media/ProtectedMediaViewer';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { ThumbnailField } from '@/components/ui/ThumbnailField';
import { ExpandableDescriptionBox } from '@/components/ui/ExpandableDescriptionBox';
import { CoursePracticePanel } from '@/components/courses/CoursePracticePanel';
import { SeoHead } from '@/components/seo/SeoHead';

const curriculumTypeLabels: Record<CurriculumType, string> = {
  [CurriculumType.Video]: 'Video',
  [CurriculumType.Document]: 'Document / PDF',
  [CurriculumType.Quiz]: 'Quiz',
  [CurriculumType.Assignment]: 'Assignment',
};

export function CourseDetailPage() {
  const { courseId = '' } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const [enrollConfirmOpen, setEnrollConfirmOpen] = useState(false);
  const [deleteCourseOpen, setDeleteCourseOpen] = useState(false);
  const [editCourseOpen, setEditCourseOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [addItemSectionId, setAddItemSectionId] = useState<string | null>(null);
  const [linkExamOpen, setLinkExamOpen] = useState(false);
  const [selectedExamToLink, setSelectedExamToLink] = useState('');
  const [newInstructorId, setNewInstructorId] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [openingItemId, setOpeningItemId] = useState<string | null>(null);
  const [viewerAccess, setViewerAccess] = useState<MediaAccessResponse | null>(null);

  // Edit course local form
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editThumbnailUrl, setEditThumbnailUrl] = useState('');
  const [editPrice, setEditPrice] = useState(0);
  const [editLevel, setEditLevel] = useState<CourseLevel>(CourseLevel.Beginner);

  const courseQuery = useQuery({
    queryKey: queryKeys.courses.detail(courseId),
    queryFn: () => coursesApi.getById(courseId),
    enabled: Boolean(courseId),
  });

  const courseExamsQuery = useQuery({
    queryKey: ['exams', 'by-course', courseId],
    queryFn: () => examsApi.getByCourse(courseId),
    enabled: Boolean(courseId),
  });

  const allStaffExamsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
    enabled: staff && linkExamOpen,
  });

  const accessQuery = useQuery({
    queryKey: queryKeys.courses.access(courseId),
    queryFn: () => enrollmentApi.checkAccess(courseId),
    enabled: Boolean(courseId) && isAuthenticated,
  });

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
    enabled: isAuthenticated,
  });

  const courseProgressQuery = useQuery({
    queryKey: ['study', 'course-progress', courseId],
    queryFn: () => studyApi.getCourseProgress(courseId),
    enabled: Boolean(courseId) && isAuthenticated && !staff,
  });

  const toggleItemProgressMutation = useMutation({
    mutationFn: (item: { id: string; type: CurriculumType; completed: boolean }) =>
      studyApi.updateCourseItemProgress(courseId, {
        itemId: item.id,
        contentType: CurriculumType[item.type] ?? 'Document',
        markCompleted: !item.completed,
        watchedSecondsDelta: 60,
        timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study', 'course-progress', courseId] });
      queryClient.invalidateQueries({ queryKey: ['study', 'dashboard'] });
      toast.success('Progress saved');
    },
    onError: (err) => toast.error('Progress update failed', extractApiError(err).message),
  });

  useStudySessionTracker({
    enabled: Boolean(courseId) && isAuthenticated && !staff && Boolean(accessQuery.data?.hasAccess),
    courseId,
    contentType: 'CourseLesson',
  });

  const sectionForm = useForm<CreateSectionFormValues>({
    resolver: zodResolver(createSectionSchema),
    defaultValues: { title: '' },
  });

  const itemForm = useForm<CreateCurriculumItemFormValues>({
    resolver: zodResolver(createCurriculumItemSchema),
    defaultValues: {
      title: '',
      type: CurriculumType.Video,
      contentUrl: '',
      isFreePreview: false,
      durationSeconds: 0,
    },
  });

  const invalidateCourse = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.courses.detail(courseId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
  };

  const enrollMutation = useMutation({
    mutationFn: () => {
      const c = courseQuery.data;
      const effectivePrice =
        c && c.discountCoursePrice > 0 && c.discountCoursePrice < c.coursePrice
          ? c.discountCoursePrice
          : (c?.coursePrice ?? 0);
      return enrollmentApi.buyCourse(courseId, effectivePrice);
    },
    onSuccess: (res) => {
      toast.success('Enrolled!', res.message);
      setEnrollConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.access(courseId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.myEnrollments });
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      invalidateCourse();
    },
    onError: (err) => toast.error('Enrollment failed', extractApiError(err).message),
  });

  const statusMutation = useMutation({
    mutationFn: (publish: boolean) =>
      publish ? coursesApi.publish(courseId) : coursesApi.unpublish(courseId),
    onSuccess: (res) => {
      toast.success('Status updated', res.message);
      invalidateCourse();
    },
    onError: (err) => toast.error('Failed to change status', extractApiError(err).message),
  });

  const patchCourseMutation = useMutation({
    mutationFn: () =>
      coursesApi.patch(courseId, {
        Title: editTitle,
        Description: editDesc,
        ThumbnailUrl: editThumbnailUrl.trim(),
        CoursePrice: Number(editPrice),
        Level: editLevel,
      }),
    onSuccess: () => {
      toast.success('Course updated');
      setEditCourseOpen(false);
      invalidateCourse();
    },
    onError: (err) => toast.error('Update failed', extractApiError(err).message),
  });

  const deleteCourseMutation = useMutation({
    mutationFn: () => coursesApi.delete(courseId),
    onSuccess: () => {
      toast.success('Course deleted');
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      navigate('/courses');
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  const addSectionMutation = useMutation({
    mutationFn: (vals: CreateSectionFormValues) => coursesApi.addSection(courseId, vals),
    onSuccess: () => {
      toast.success('Section added');
      sectionForm.reset();
      setAddSectionOpen(false);
      invalidateCourse();
    },
    onError: (err) => toast.error('Could not add section', extractApiError(err).message),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (sectionId: string) => coursesApi.deleteSection(courseId, sectionId),
    onSuccess: () => {
      toast.success('Section removed');
      invalidateCourse();
    },
    onError: (err) => toast.error('Failed to remove section', extractApiError(err).message),
  });

  const reorderSectionsMutation = useMutation({
    mutationFn: (orderedIds: string[]) => coursesApi.reorderSections(courseId, orderedIds),
    onSuccess: invalidateCourse,
    onError: (err) => toast.error('Reorder failed', extractApiError(err).message),
  });

  const addItemMutation = useMutation({
    mutationFn: (vals: CreateCurriculumItemFormValues) =>
      coursesApi.addItem(courseId, addItemSectionId!, vals),
    onSuccess: () => {
      toast.success('Curriculum item added');
      itemForm.reset();
      setAddItemSectionId(null);
      invalidateCourse();
    },
    onError: (err) => toast.error('Failed to add item', extractApiError(err).message),
  });

  const deleteItemMutation = useMutation({
    mutationFn: ({ sectionId, itemId }: { sectionId: string; itemId: string }) =>
      coursesApi.deleteItem(courseId, sectionId, itemId),
    onSuccess: () => {
      toast.success('Item deleted');
      invalidateCourse();
    },
    onError: (err) => toast.error('Failed to delete item', extractApiError(err).message),
  });

  const addInstructorMutation = useMutation({
    mutationFn: (instructorId: string) => coursesApi.addInstructor(courseId, instructorId),
    onSuccess: () => {
      toast.success('Instructor assigned');
      setNewInstructorId('');
      invalidateCourse();
    },
    onError: (err) => toast.error('Could not assign instructor', extractApiError(err).message),
  });

  const removeInstructorMutation = useMutation({
    mutationFn: (instructorId: string) => coursesApi.removeInstructor(courseId, instructorId),
    onSuccess: () => {
      toast.success('Instructor removed');
      invalidateCourse();
    },
    onError: (err) => toast.error('Could not remove instructor', extractApiError(err).message),
  });

  const linkExamMutation = useMutation({
    mutationFn: ({ examId, targetCourseId }: { examId: string; targetCourseId: string }) =>
      examsApi.linkCourse(examId, targetCourseId),
    onSuccess: (_, vars) => {
      toast.success(vars.targetCourseId ? 'Exam linked to course' : 'Exam unlinked from course');
      setLinkExamOpen(false);
      setSelectedExamToLink('');
      queryClient.invalidateQueries({ queryKey: ['exams', 'by-course', courseId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.all });
    },
    onError: (err) => toast.error('Could not update exam link', extractApiError(err).message),
  });

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const res = await storageApi.uploadCoursePdf(file);
      itemForm.setValue('contentUrl', res.url, { shouldValidate: true });
      itemForm.setValue('type', CurriculumType.Document);
      toast.success('PDF uploaded', res.message);
    } catch (err) {
      toast.error('Upload failed', extractApiError(err).message);
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleOpenCurriculumItem = async (itemId: string) => {
    setOpeningItemId(itemId);
    try {
      const access = await coursesApi.getItemMediaAccess(courseId, itemId);
      setViewerAccess(access);
    } catch (err) {
      toast.error('Unable to open material', extractApiError(err).message);
    } finally {
      setOpeningItemId(null);
    }
  };

  if (courseQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (courseQuery.isError || !courseQuery.data) {
    return (
      <ErrorBanner
        error={courseQuery.error}
        title="Course not found"
        onRetry={() => courseQuery.refetch()}
      />
    );
  }

  const course = courseQuery.data;
  const linkedExams = courseExamsQuery.data ?? [];
  const effectiveCoursePrice =
    course.discountCoursePrice > 0 && course.discountCoursePrice < course.coursePrice
      ? course.discountCoursePrice
      : course.coursePrice;
  const walletBalance = walletQuery.data?.balance ?? 0;
  const hasAccess =
    staff ||
    Boolean(accessQuery.data?.hasAccess) ||
    (isAuthenticated && effectiveCoursePrice === 0);
  const isStudentPurchased = !staff && isAuthenticated && Boolean(accessQuery.data?.hasAccess);
  const sortedSections = [...course.sections].sort((a, b) => a.orderIndex - b.orderIndex);

  const openEditModal = () => {
    setEditTitle(course.title);
    setEditDesc(course.description);
    setEditThumbnailUrl(course.thumbnailUrl ?? '');
    setEditPrice(course.coursePrice);
    setEditLevel(course.level);
    setEditCourseOpen(true);
  };

  const moveSection = (idx: number, direction: -1 | 1) => {
    const next = [...sortedSections];
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    reorderSectionsMutation.mutate(next.map((s) => s.id));
  };

  return (
    <div className="space-y-6">
      <SeoHead
        title={`${course.title} (${course.courseId}) | ExamSolution`}
        description={
          course.description ||
          `Structured online course "${course.title}" with ${sortedSections.length} curriculum sections and ${linkedExams.length} included exam(s).`
        }
        keywords={`${course.title}, ${course.courseId}, online course, syllabus, exam preparation`}
        canonicalPath={`/courses/${course.courseId}`}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: course.title,
          courseCode: course.courseId,
          description: course.description || 'Structured learning course on ExamSolution',
          provider: {
            '@type': 'Organization',
            name: 'ExamSolution',
          },
        }}
      />

      <PageHeader
        breadcrumbs={[{ label: 'Courses', to: '/courses' }, { label: course.courseId }]}
        title={course.title}
        actions={
          <>
            {!accessQuery.data?.hasAccess && !staff && (
              isAuthenticated ? (
                <Button
                  onClick={() => setEnrollConfirmOpen(true)}
                  leftIcon={<Coins className="h-4 w-4" />}
                >
                  Enroll ({formatCoins(effectiveCoursePrice)})
                </Button>
              ) : (
                <Link to={`/login?from=${encodeURIComponent(`/courses/${course.courseId}`)}`}>
                  <Button leftIcon={<Coins className="h-4 w-4" />}>
                    Sign In to Enroll ({formatCoins(effectiveCoursePrice)})
                  </Button>
                </Link>
              )
            )}
            {accessQuery.data?.hasAccess && (
              <Badge variant="success" className="px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active Enrollment
              </Badge>
            )}
            {staff && (
              <>
                <Button variant="outline" size="sm" onClick={openEditModal} leftIcon={<Edit3 className="h-4 w-4" />}>
                  Edit
                </Button>
                <Button
                  variant={course.status === CourseStatus.Published ? 'outline' : 'success'}
                  size="sm"
                  isLoading={statusMutation.isPending}
                  onClick={() => statusMutation.mutate(course.status !== CourseStatus.Published)}
                  leftIcon={<Globe className="h-4 w-4" />}
                >
                  {course.status === CourseStatus.Published ? 'Unpublish' : 'Publish'}
                </Button>
              </>
            )}
            {admin && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteCourseOpen(true)}
                leftIcon={<Trash2 className="h-4 w-4" />}
              >
                Delete
              </Button>
            )}
          </>
        }
      />

      {isStudentPurchased ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <div className="aspect-video w-20 sm:w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
              <ThumbnailImage src={course.thumbnailUrl} alt={course.title} kind="course" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="success">Enrolled</Badge>
                <span className="font-mono text-xs text-slate-500">{course.courseId}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                {sortedSections.length} sections • {linkedExams.length} assessments • Topic practice enabled
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
            <ThumbnailImage src={course.thumbnailUrl} alt={course.title} kind="course" />
          </div>
          <div className="p-3.5 sm:p-4">
            <ExpandableDescriptionBox
              label="Course Description"
              text={course.description}
              fallback="Structured learning course."
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Curriculum Sections */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title="Course Curriculum"
              description={
                courseProgressQuery.data
                  ? `${sortedSections.length} sections · Progress: ${courseProgressQuery.data.completedCount}/${courseProgressQuery.data.totalItems} (${courseProgressQuery.data.completionPercentage}%)`
                  : `${sortedSections.length} sections`
              }
              action={
                staff && (
                  <Button size="sm" onClick={() => setAddSectionOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                    Add Section
                  </Button>
                )
              }
            />
            <CardBody className="space-y-4">
              {sortedSections.length === 0 ? (
                <EmptyState
                  title="No curriculum sections yet"
                  description={
                    staff
                      ? 'Add your first section and attach videos, documents, quizzes, or assignments.'
                      : 'The instructor has not added syllabus sections to this course yet.'
                  }
                />
              ) : (
                sortedSections.map((section, idx) => {
                  const sortedItems = [...section.items].sort((a, b) => a.orderIndex - b.orderIndex);
                  return (
                    <div
                      key={section.id}
                      className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            Section {idx + 1}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {section.title}
                          </h4>
                        </div>
                        {staff && (
                          <div className="flex items-center gap-1">
                            <Button
                              size="xs"
                              variant="ghost"
                              disabled={idx === 0}
                              onClick={() => moveSection(idx, -1)}
                              aria-label="Move section up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              disabled={idx === sortedSections.length - 1}
                              onClick={() => moveSection(idx, 1)}
                              aria-label="Move section down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => setAddItemSectionId(section.id)}
                              leftIcon={<Plus className="h-3.5 w-3.5" />}
                            >
                              Item
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              onClick={() => deleteSectionMutation.mutate(section.id)}
                              aria-label="Delete section"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          </div>
                        )}
                      </div>

                      {sortedItems.length === 0 ? (
                        <p className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                          No items in this section.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {sortedItems.map((item) => {
                            const unlocked = hasAccess || item.isFreePreview;
                            return (
                              <div
                                key={item.id}
                                className="flex flex-col items-start justify-between gap-2.5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-3"
                              >
                                <div className="flex min-w-0 w-full items-center gap-3 sm:w-auto">
                                  {item.type === CurriculumType.Video ? (
                                    <PlayCircle className="h-4 w-4 shrink-0 text-indigo-600" />
                                  ) : (
                                    <FileText className="h-4 w-4 shrink-0 text-sky-600" />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium text-slate-900 dark:text-white">
                                      {item.title}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {curriculumTypeLabels[item.type]}
                                      {item.durationSeconds > 0 &&
                                        ` · ${formatDurationSeconds(item.durationSeconds)}`}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
                                  {item.isFreePreview && <Badge variant="info">Preview</Badge>}
                                  {hasAccess && !staff && (() => {
                                    const completed = (courseProgressQuery.data?.completedItemIds ?? []).includes(item.id);
                                    return (
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant={completed ? 'primary' : 'ghost'}
                                        onClick={() =>
                                          toggleItemProgressMutation.mutate({
                                            id: item.id,
                                            type: item.type,
                                            completed,
                                          })
                                        }
                                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                      >
                                        {completed ? 'Completed' : 'Mark Done'}
                                      </Button>
                                    );
                                  })()}
                                  {unlocked && item.contentUrl ? (
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant="outline"
                                      isLoading={openingItemId === item.id}
                                      onClick={() => void handleOpenCurriculumItem(item.id)}
                                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                                    >
                                      Open on Platform
                                    </Button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                      <Lock className="h-3.5 w-3.5" />
                                      Locked
                                    </span>
                                  )}
                                  {staff && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        deleteItemMutation.mutate({ sectionId: section.id, itemId: item.id })
                                      }
                                      aria-label="Delete curriculum item"
                                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:text-rose-600"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Exams Included in This Course"
              description={`${linkedExams.length} exam(s) linked to ${course.courseId}`}
              action={
                staff && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setLinkExamOpen(true)}
                      leftIcon={<Link2 className="h-4 w-4" />}
                    >
                      Link Exam
                    </Button>
                    <Link to={`/exams/new?courseId=${encodeURIComponent(course.courseId)}`}>
                      <Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                        New Course Exam
                      </Button>
                    </Link>
                  </div>
                )
              }
            />
            <CardBody className="space-y-3">
              {linkedExams.length === 0 ? (
                <EmptyState
                  icon={<ClipboardCheck className="h-5 w-5" />}
                  title="No exams linked to this course yet"
                  description={
                    staff
                      ? 'Create a course exam or link an existing exam so enrolled students can attempt it here.'
                      : 'Assessments for this course will appear here once added by the instructor.'
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {linkedExams.map((ex) => {
                    const schedule = getExamScheduleState(ex.scheduledStartTime, ex.scheduledEndTime);
                    return (
                    <div
                      key={ex.examId}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:w-32 dark:bg-slate-800">
                          <ThumbnailImage src={ex.thumbnailUrl} alt={ex.title} kind="exam" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="neutral">{ex.examId}</Badge>
                            {ex.settings?.requireProctoring && <Badge variant="warning">Proctored</Badge>}
                            {schedule.isBeforeStart && ex.scheduledStartTime && (
                              <Badge variant="warning">Opens {formatDate(ex.scheduledStartTime, true)}</Badge>
                            )}
                            {!schedule.isBeforeStart && schedule.isAfterEnd && (
                              <Badge variant="info">Schedule Ended · Still Open</Badge>
                            )}
                          </div>
                          <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                            {ex.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {ex.durationMinutes}m
                            </span>
                            <span>{ex.questionCount} questions</span>
                            <span>Pass: {ex.passingMarks}/{ex.totalMarks}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {staff && (
                          <Button
                            size="xs"
                            variant="ghost"
                            aria-label="Unlink exam from course"
                            onClick={() => linkExamMutation.mutate({ examId: ex.examId, targetCourseId: '' })}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        )}
                        {!isAuthenticated ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              navigate(`/login?from=${encodeURIComponent(`/courses/${course.courseId}`)}`)
                            }
                            leftIcon={<Lock className="h-3.5 w-3.5" />}
                          >
                            Sign In
                          </Button>
                        ) : !hasAccess ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEnrollConfirmOpen(true)}
                            leftIcon={<Lock className="h-3.5 w-3.5" />}
                          >
                            Enroll to Unlock
                          </Button>
                        ) : schedule.isBeforeStart && !staff ? (
                          <Button size="sm" variant="outline" disabled leftIcon={<Lock className="h-3.5 w-3.5" />}>
                            Scheduled (Locked)
                          </Button>
                        ) : (
                          <Link to={`/exams/${ex.examId}`}>
                            <Button size="sm">Open Exam</Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}
            </CardBody>
          </Card>

          {(hasAccess || staff) && <CoursePracticePanel courseId={course.courseId} />}
        </div>

        {/* Metadata & Instructors */}
        <div className="space-y-4">
          <Card>
            <CardHeader title="Course Details" />
            <CardBody className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Course Code</span>
                <span className="font-mono font-semibold">{course.courseId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Status</span>
                <Badge variant={course.status === CourseStatus.Published ? 'success' : 'warning'}>
                  {CourseStatus[course.status]}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Level</span>
                <span className="font-medium">{CourseLevel[course.level]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Price</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {formatCoins(course.coursePrice)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Enrollments</span>
                <span className="font-medium">{course.enrollmentCount}</span>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Instructors"
              description="Assigned instructor User IDs"
              action={<Users className="h-4 w-4 text-slate-400" />}
            />
            <CardBody className="space-y-3">
              {course.instructorIds.length === 0 ? (
                <p className="text-xs text-slate-500">No instructors assigned.</p>
              ) : (
                <div className="space-y-2">
                  {course.instructorIds.map((id) => (
                    <div
                      key={id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <span className="font-mono font-semibold">{id}</span>
                      {admin && (
                        <button
                          type="button"
                          onClick={() => removeInstructorMutation.mutate(id)}
                          className="cursor-pointer text-rose-500 hover:text-rose-700"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {admin && (
                <div className="flex gap-2 pt-2">
                  <Input
                    placeholder="Instructor 9-digit User ID"
                    value={newInstructorId}
                    onChange={(e) => setNewInstructorId(e.target.value)}
                  />
                  <Button
                    size="sm"
                    onClick={() => newInstructorId.trim() && addInstructorMutation.mutate(newInstructorId.trim())}
                    isLoading={addInstructorMutation.isPending}
                    leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                  >
                    Add
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Enroll Confirm Dialog */}
      <ConfirmDialog
        open={enrollConfirmOpen}
        onClose={() => setEnrollConfirmOpen(false)}
        onConfirm={() => enrollMutation.mutate()}
        variant="primary"
        title="Confirm Course Enrollment"
        confirmLabel={`Pay ${formatCoins(effectiveCoursePrice)}`}
        isLoading={enrollMutation.isPending}
        message={
          walletBalance < effectiveCoursePrice
            ? `This course costs ${formatCoins(effectiveCoursePrice)}, and your current balance is ${walletBalance} Coins. Earn +100 coins per verified friend referral on the Wallet page!`
            : `Enroll in "${course.title}" for ${formatCoins(effectiveCoursePrice)}. Your current wallet balance is ${walletBalance} Coins (remaining after purchase: ${walletBalance - effectiveCoursePrice} Coins).`
        }
      />

      {/* Delete Course Dialog */}
      <ConfirmDialog
        open={deleteCourseOpen}
        onClose={() => setDeleteCourseOpen(false)}
        onConfirm={() => deleteCourseMutation.mutate()}
        title="Delete Course"
        confirmLabel="Delete Course"
        isLoading={deleteCourseMutation.isPending}
        message={`Are you sure you want to permanently delete "${course.title}"? This action cannot be undone.`}
      />

      {/* Edit Course Modal */}
      <Modal
        open={editCourseOpen}
        onClose={() => setEditCourseOpen(false)}
        title="Edit Course"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditCourseOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => patchCourseMutation.mutate()}
              isLoading={patchCourseMutation.isPending}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          <Textarea
            label="Description"
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            rows={3}
          />
          <ThumbnailField
            label="Course Thumbnail"
            kind="course"
            value={editThumbnailUrl}
            onChange={setEditThumbnailUrl}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Price (Coins)"
              type="number"
              min={0}
              value={editPrice}
              onChange={(e) => setEditPrice(Number(e.target.value))}
            />
            <Select
              label="Level"
              value={editLevel}
              onChange={(e) => setEditLevel(Number(e.target.value) as CourseLevel)}
              options={[
                { label: 'Beginner', value: CourseLevel.Beginner },
                { label: 'Intermediate', value: CourseLevel.Intermediate },
                { label: 'Advanced', value: CourseLevel.Advanced },
                { label: 'All Levels', value: CourseLevel.AllLevels },
              ]}
            />
          </div>
        </div>
      </Modal>

      {/* Add Section Modal */}
      <Modal
        open={addSectionOpen}
        onClose={() => setAddSectionOpen(false)}
        title="Add Curriculum Section"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddSectionOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-section-form" isLoading={addSectionMutation.isPending}>
              Add Section
            </Button>
          </>
        }
      >
        <form
          id="add-section-form"
          onSubmit={sectionForm.handleSubmit((vals) => addSectionMutation.mutate(vals))}
        >
          <Input
            label="Section Title"
            placeholder="e.g. Module 1: Fundamentals"
            error={sectionForm.formState.errors.title?.message}
            {...sectionForm.register('title')}
          />
        </form>
      </Modal>

      {/* Add Curriculum Item Modal */}
      <Modal
        open={Boolean(addItemSectionId)}
        onClose={() => setAddItemSectionId(null)}
        title="Add Curriculum Item"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddItemSectionId(null)}>
              Cancel
            </Button>
            <Button type="submit" form="add-item-form" isLoading={addItemMutation.isPending}>
              Add Item
            </Button>
          </>
        }
      >
        <form
          id="add-item-form"
          onSubmit={itemForm.handleSubmit((vals) => addItemMutation.mutate(vals))}
          className="space-y-4"
        >
          <Input
            label="Item Title"
            placeholder="e.g. Lecture 1 Notes / Video"
            error={itemForm.formState.errors.title?.message}
            {...itemForm.register('title')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Content Type"
              options={[
                { label: 'Video', value: CurriculumType.Video },
                { label: 'Document / PDF', value: CurriculumType.Document },
                { label: 'Quiz', value: CurriculumType.Quiz },
                { label: 'Assignment', value: CurriculumType.Assignment },
              ]}
              {...itemForm.register('type', { valueAsNumber: true })}
            />
            <Input
              label="Duration (Seconds)"
              type="number"
              min={0}
              {...itemForm.register('durationSeconds')}
            />
          </div>
          <Input
            label="Content URL"
            placeholder="Upload protected PDF below or paste YouTube URL (https://youtu.be/...)"
            error={itemForm.formState.errors.contentUrl?.message}
            {...itemForm.register('contentUrl')}
          />
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 p-3 text-xs hover:border-indigo-400 dark:border-slate-700">
              <span className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                <Upload className="h-4 w-4 text-indigo-600" />
                {uploadingMedia ? 'Uploading PDF...' : 'Upload PDF Material (max 20MB)'}
              </span>
              <input
                type="file"
                accept=".pdf"
                onChange={handleUploadPdf}
                disabled={uploadingMedia}
                className="sr-only"
              />
              <span className="rounded-lg bg-indigo-50 px-2 py-1 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                PDF
              </span>
            </label>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Uploaded PDFs use signed platform streaming; videos must be embedded via YouTube URLs only.
          </p>
          <Checkbox
            label="Allow free preview without enrollment"
            {...itemForm.register('isFreePreview')}
          />
        </form>
      </Modal>

      <ProtectedMediaViewerModal
        access={viewerAccess}
        onClose={() => setViewerAccess(null)}
      />

      <Modal
        open={linkExamOpen}
        onClose={() => setLinkExamOpen(false)}
        title={`Link Exam to Course ${course.courseId}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setLinkExamOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedExamToLink}
              isLoading={linkExamMutation.isPending}
              onClick={() =>
                selectedExamToLink &&
                linkExamMutation.mutate({ examId: selectedExamToLink, targetCourseId: course.courseId })
              }
            >
              Link Exam
            </Button>
          </>
        }
      >
        <Select
          label="Select Existing Exam"
          placeholder="Choose an exam..."
          value={selectedExamToLink}
          onChange={(e) => setSelectedExamToLink(e.target.value)}
          options={(allStaffExamsQuery.data ?? [])
            .filter((e) => e.courseId !== course.courseId)
            .map((e) => ({
              label: `${e.examId} — ${e.title}`,
              value: e.examId,
            }))}
        />
      </Modal>
    </div>
  );
}
