import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronRight, Layers, Search, Users } from 'lucide-react';
import { monitoringApi } from '@/api/monitoring.api';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export function CoursesAndSeriesDrilldown({ mode }: { mode: 'teacher' | 'admin' }) {
  const [tab, setTab] = useState<'courses' | 'series'>('courses');
  const [search, setSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);

  const coursesQuery = useQuery({
    queryKey: ['monitoring', 'courses', search],
    queryFn: () => monitoringApi.getCoursesAnalytics(search || undefined),
    enabled: tab === 'courses',
  });

  const seriesQuery = useQuery({
    queryKey: ['monitoring', 'series', search],
    queryFn: () => monitoringApi.getSeriesAnalytics(search || undefined),
    enabled: tab === 'series',
  });

  const courseStudentsQuery = useQuery({
    queryKey: ['monitoring', 'course-students', selectedCourseId],
    queryFn: () => monitoringApi.getCourseStudents(selectedCourseId!),
    enabled: tab === 'courses' && Boolean(selectedCourseId),
  });

  const seriesStudentsQuery = useQuery({
    queryKey: ['monitoring', 'series-students', selectedSeriesId],
    queryFn: () => monitoringApi.getSeriesStudents(selectedSeriesId!),
    enabled: tab === 'series' && Boolean(selectedSeriesId),
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title={mode === 'teacher' ? 'My Students Tracking' : 'Student Tracking & Course/Series Analytics'}
        description={
          mode === 'teacher'
            ? 'Track completion rates, study minutes, exam scores, and live online status for students enrolled in your courses & exam series.'
            : 'Filter and drill down into enrolled students strictly scoped to your Accepted connected Teachers.'
        }
        actions={
          <Tabs
            activeTab={tab}
            onChange={(k) => {
              setTab(k as 'courses' | 'series');
              setSelectedCourseId(null);
              setSelectedSeriesId(null);
            }}
            tabs={[
              { id: 'courses', label: 'Courses' },
              { id: 'series', label: 'Exam Series' },
            ]}
          />
        }
      />

      {tab === 'courses' ? (
        selectedCourseId ? (
          <Card>
            <CardHeader
              title={courseStudentsQuery.data?.course.title ?? selectedCourseId}
              description={`${courseStudentsQuery.data?.students.length ?? 0} enrolled student(s)`}
              action={
                <Button size="xs" variant="outline" onClick={() => setSelectedCourseId(null)}>
                  Back to Courses
                </Button>
              }
            />
            <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
              {courseStudentsQuery.isLoading ? (
                <Skeleton className="h-40" />
              ) : (courseStudentsQuery.data?.students ?? []).length === 0 ? (
                <EmptyState icon={<Users className="h-6 w-6" />} title="No enrolled students" description="Students enrolled in this course will appear here." />
              ) : (
                courseStudentsQuery.data!.students.map((stu) => (
                  <div key={stu.userId} className="flex flex-col gap-2 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={stu.fullName} src={stu.profilePicture} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">{stu.fullName}</p>
                        <p className="truncate text-xs text-slate-500">{stu.email} · {stu.userId}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                      <Badge variant={stu.isOnline ? 'success' : 'neutral'}>{stu.liveActivity}</Badge>
                      <span>{stu.completedItems}/{stu.totalItems} ({stu.completionPercentage}%)</span>
                      <span>{stu.studyMinutes}m studied</span>
                      <span>Exams: {stu.examsAttempted} ({stu.averageExamPercentage}%)</span>
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardHeader
              title="Courses Overview"
              action={
                <div className="w-full sm:w-64">
                  <Input
                    placeholder="Filter courses..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    leftIcon={<Search className="h-4 w-4" />}
                  />
                </div>
              }
            />
            <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
              {coursesQuery.isLoading ? (
                <Skeleton className="h-40" />
              ) : (coursesQuery.data?.courses ?? []).length === 0 ? (
                <EmptyState icon={<BookOpen className="h-6 w-6" />} title="No courses available" description="Connect with Teachers or create a course to track student progress." />
              ) : (
                coursesQuery.data!.courses.map((c) => (
                  <div key={c.courseId} className="flex flex-col items-start justify-between gap-2.5 py-3 text-sm sm:flex-row sm:items-center sm:gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{c.title}</p>
                      <p className="text-xs text-slate-500">
                        {c.courseId} · {c.enrolledStudents} enrolled · Avg completion: {c.averageCompletionPercentage}% · {c.examAttemptsCount} attempts
                      </p>
                    </div>
                    <Button size="xs" variant="outline" onClick={() => setSelectedCourseId(c.courseId)} rightIcon={<ChevronRight className="h-3.5 w-3.5" />}>
                      View Students
                    </Button>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        )
      ) : selectedSeriesId ? (
        <Card>
          <CardHeader
            title={seriesStudentsQuery.data?.series.title ?? selectedSeriesId}
            description={`${seriesStudentsQuery.data?.students.length ?? 0} enrolled student(s)`}
            action={
              <Button size="xs" variant="outline" onClick={() => setSelectedSeriesId(null)}>
                Back to Exam Series
              </Button>
            }
          />
          <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
            {seriesStudentsQuery.isLoading ? (
              <Skeleton className="h-40" />
            ) : (seriesStudentsQuery.data?.students ?? []).length === 0 ? (
              <EmptyState icon={<Users className="h-6 w-6" />} title="No enrolled students" description="Students enrolled in this exam series will appear here." />
            ) : (
              seriesStudentsQuery.data!.students.map((stu) => (
                <div key={stu.userId} className="flex flex-col gap-2 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={stu.fullName} src={stu.profilePicture} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{stu.fullName}</p>
                      <p className="truncate text-xs text-slate-500">{stu.email} · {stu.userId}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                    <Badge variant={stu.isOnline ? 'success' : 'neutral'}>{stu.liveActivity}</Badge>
                    <span>Exams: {stu.examsCompleted}/{stu.totalExamsInSeries}</span>
                    <span>Avg: {stu.averagePercentage}%</span>
                    <span>Passed: {stu.passedCount}</span>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Exam Series Overview"
            action={
              <div className="w-full sm:w-64">
                <Input
                  placeholder="Filter exam series..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>
            }
          />
          <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
            {seriesQuery.isLoading ? (
              <Skeleton className="h-40" />
            ) : (seriesQuery.data?.examSeries ?? []).length === 0 ? (
              <EmptyState icon={<Layers className="h-6 w-6" />} title="No exam series available" description="Connect with Teachers or create an exam series to track participation." />
            ) : (
              seriesQuery.data!.examSeries.map((s) => (
                <div key={s.seriesId} className="flex flex-col items-start justify-between gap-2.5 py-3 text-sm sm:flex-row sm:items-center sm:gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{s.title}</p>
                    <p className="text-xs text-slate-500">
                      {s.seriesId} · {s.examsCount} exams · {s.enrolledStudents} enrolled · Participation: {s.participationRatePercentage}% · Pass Rate: {s.passRatePercentage}%
                    </p>
                  </div>
                  <Button size="xs" variant="outline" onClick={() => setSelectedSeriesId(s.seriesId)} rightIcon={<ChevronRight className="h-3.5 w-3.5" />}>
                    View Students
                  </Button>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
