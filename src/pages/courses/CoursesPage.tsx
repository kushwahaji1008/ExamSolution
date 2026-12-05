import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, CheckCircle2, Plus, Search, Users } from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatCoins, isStaffRole } from '@/lib/utils';
import { createCourseSchema, type CreateCourseFormValues } from '@/schemas/course.schemas';
import { CourseLevel, CourseStatus } from '@/types/course.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { ThumbnailField } from '@/components/ui/ThumbnailField';
import { SeoHead } from '@/components/seo/SeoHead';

const levelLabels: Record<CourseLevel, string> = {
  [CourseLevel.Beginner]: 'Beginner',
  [CourseLevel.Intermediate]: 'Intermediate',
  [CourseLevel.Advanced]: 'Advanced',
  [CourseLevel.AllLevels]: 'All Levels',
};

const statusBadge = (status: CourseStatus) => {
  switch (status) {
    case CourseStatus.Published:
      return <Badge variant="success">Published</Badge>;
    case CourseStatus.Archived:
      return <Badge variant="neutral">Archived</Badge>;
    default:
      return <Badge variant="warning">Draft</Badge>;
  }
};

export function CoursesPage() {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [tab, setTab] = useState<'all' | 'enrolled'>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [levelFilter, setLevelFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);

  const coursesQuery = useQuery({
    queryKey: ['courses', 'all', debouncedSearch.trim()],
    queryFn: () => coursesApi.search(debouncedSearch),
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.courses.myEnrollments,
    queryFn: enrollmentApi.getMyCourses,
    enabled: isAuthenticated,
  });

  const enrolledCourseIds = useMemo(
    () => new Set((enrollmentsQuery.data ?? []).map((e) => e.courseId)),
    [enrollmentsQuery.data],
  );

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateCourseFormValues>({
    resolver: zodResolver(createCourseSchema),
    defaultValues: {
      title: '',
      description: '',
      thumbnailUrl: '',
      level: CourseLevel.Beginner,
      coursePrice: 0,
    },
  });

  const createMutation = useMutation({
    mutationFn: coursesApi.create,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      toast.success('Course created', `${created.title} (${created.courseId})`);
      reset();
      setCreateOpen(false);
    },
    onError: (err) => {
      toast.error('Failed to create course', extractApiError(err).message);
    },
  });

  const filteredCourses = useMemo(() => {
    const list = coursesQuery.data ?? [];
    return list.filter((course) => {
      if (tab === 'enrolled' && !enrolledCourseIds.has(course.courseId)) return false;
      if (!staff && course.status !== CourseStatus.Published && !enrolledCourseIds.has(course.courseId)) {
        return false;
      }
      if (levelFilter !== '' && course.level !== Number(levelFilter)) return false;
      if (statusFilter !== '' && course.status !== Number(statusFilter)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches =
          course.title.toLowerCase().includes(q) ||
          course.description.toLowerCase().includes(q) ||
          course.courseId.toLowerCase().includes(q) ||
          (course.id ?? '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [coursesQuery.data, tab, enrolledCourseIds, staff, levelFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      <SeoHead
        title="Courses & Guided Learning Programs | ExamSolution"
        description="Search and enroll in structured courses by name or Course ID, with video lectures, protected PDF notes, and linked assessments."
        keywords="online courses, course catalog, exam prep courses, structured curriculum, ExamSolution"
        canonicalPath="/courses"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'ExamSolution Course Catalog',
          numberOfItems: filteredCourses.length,
          itemListElement: filteredCourses.slice(0, 20).map((c, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${c.title} (${c.courseId})`,
            url: typeof window !== 'undefined' ? `${window.location.origin}/courses/${c.courseId}` : `/courses/${c.courseId}`,
          })),
        }}
      />

      <PageHeader
        title="Courses & Curriculum"
        description="Search courses by name or ID (e.g. CRS-123456), inspect included exams, and enroll seamlessly."
        actions={
          staff && (
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Create Course
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={
            isAuthenticated
              ? [
                  { id: 'all', label: 'Course Catalog', count: coursesQuery.data?.length ?? 0 },
                  { id: 'enrolled', label: 'My Enrolled', count: enrolledCourseIds.size },
                ]
              : [{ id: 'all', label: 'Course Catalog', count: coursesQuery.data?.length ?? 0 }]
          }
        />

        <div className={`grid grid-cols-1 gap-2.5 md:w-auto ${staff ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <Input
            placeholder="Search by course name or ID (CRS-...)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
          <Select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            placeholder="All Levels"
            options={[
              { label: 'Beginner', value: CourseLevel.Beginner },
              { label: 'Intermediate', value: CourseLevel.Intermediate },
              { label: 'Advanced', value: CourseLevel.Advanced },
              { label: 'All Levels', value: CourseLevel.AllLevels },
            ]}
          />
          {staff && (
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              placeholder="All Statuses"
              options={[
                { label: 'Draft', value: CourseStatus.Draft },
                { label: 'Published', value: CourseStatus.Published },
                { label: 'Archived', value: CourseStatus.Archived },
              ]}
            />
          )}
        </div>
      </div>

      {coursesQuery.isError && (
        <ErrorBanner error={coursesQuery.error} onRetry={() => coursesQuery.refetch()} />
      )}

      {coursesQuery.isLoading ? (
        <CardGridSkeleton count={6} />
      ) : filteredCourses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No courses match your filters"
          description={
            tab === 'enrolled'
              ? 'You have not enrolled in any courses yet. Browse the catalog to get started.'
              : 'Try adjusting your search query or create a new course.'
          }
          action={
            tab === 'enrolled' ? (
              <Button variant="outline" onClick={() => setTab('all')}>
                Browse Catalog
              </Button>
            ) : staff ? (
              <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Create Course
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {filteredCourses.map((course) => {
            const isEnrolled = enrolledCourseIds.has(course.courseId);
            const totalItems = course.sections.reduce((sum, s) => sum + s.items.length, 0);

            return (
              <Card key={course.courseId} className="flex flex-col justify-between overflow-hidden transition-all hover:border-indigo-300 dark:hover:border-indigo-700">
                <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <ThumbnailImage src={course.thumbnailUrl} alt={course.title} kind="course" />
                </div>
                <CardBody className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="neutral">{course.courseId}</Badge>
                      <div className="flex items-center gap-1.5">
                        {isEnrolled && (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Enrolled
                          </Badge>
                        )}
                        {statusBadge(course.status)}
                      </div>
                    </div>

                    <Link to={`/courses/${course.courseId}`} className="mt-3 block">
                      <h2 className="line-clamp-2 text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400">
                        {course.title}
                      </h2>
                    </Link>

                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 sm:line-clamp-3 dark:text-slate-400">
                      {course.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{levelLabels[course.level] ?? 'Beginner'}</span>
                      <span>
                        {course.sections.length} sections · {totalItems} items
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {course.enrollmentCount}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {formatCoins(course.coursePrice)}
                      </span>
                      <Link to={`/courses/${course.courseId}`}>
                        <Button size="sm" variant={isEnrolled ? 'outline' : 'primary'}>
                          {isEnrolled ? 'Open Course' : staff ? 'Manage Course' : 'View & Enroll'}
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Course Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Course"
        description="Configure course metadata, difficulty level, and coin price."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-course-form"
              isLoading={createMutation.isPending}
            >
              Create Course
            </Button>
          </>
        }
      >
        <form
          id="create-course-form"
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
        >
          <Input
            label="Course Title"
            placeholder="e.g. Data Structures & Algorithms Mastery"
            error={errors.title?.message}
            {...register('title')}
          />
          <Textarea
            label="Description"
            placeholder="Outline what students will learn..."
            rows={4}
            error={errors.description?.message}
            {...register('description')}
          />
          <ThumbnailField
            label="Course Thumbnail (Optional — default image used if omitted)"
            kind="course"
            value={watch('thumbnailUrl')}
            onChange={(url) => setValue('thumbnailUrl', url, { shouldDirty: true })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Difficulty Level"
              error={errors.level?.message}
              options={[
                { label: 'Beginner', value: CourseLevel.Beginner },
                { label: 'Intermediate', value: CourseLevel.Intermediate },
                { label: 'Advanced', value: CourseLevel.Advanced },
                { label: 'All Levels', value: CourseLevel.AllLevels },
              ]}
              {...register('level', { valueAsNumber: true })}
            />
            <Input
              label="Course Price (Coins)"
              type="number"
              min={0}
              step="1"
              error={errors.coursePrice?.message}
              {...register('coursePrice')}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
