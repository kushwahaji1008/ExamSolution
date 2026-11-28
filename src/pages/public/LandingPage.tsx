import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  GraduationCap,
  Layers,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { queryKeys } from '@/lib/queryClient';
import { formatCoins } from '@/lib/utils';
import { CourseStatus } from '@/types/course.types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody } from '@/components/ui/Card';

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const { data: courses = [] } = useQuery({
    queryKey: queryKeys.courses.all,
    queryFn: coursesApi.getAll,
  });

  const { data: series = [] } = useQuery({
    queryKey: queryKeys.exams.series,
    queryFn: examsApi.getAllSeries,
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const publishedCourses = courses.filter((c) => c.status === CourseStatus.Published).slice(0, 3);
  const featuredCourses = publishedCourses.length > 0 ? publishedCourses : courses.slice(0, 3);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm sm:h-9 sm:w-9">
              <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <span className="truncate text-base font-bold tracking-tight sm:text-lg">ExamSolution</span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Link
              to="/verify-certificate"
              className="hidden items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 md:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Verify Certificate
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/login">
              <Button variant="outline" size="sm" className="px-2.5 sm:px-3">
                Sign in
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="sm" className="px-2.5 sm:px-3">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="primary" className="mb-4 px-3 py-1">
              Unified Assessment, Proctoring &amp; Learning Platform
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Deliver secure exams, live classes, and verified credentials at scale.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-400">
              Built for universities, academies, and certification programs—combining structured
              courses, AI-assisted proctoring, real-time SignalR classrooms, and instant evaluation.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to="/register">
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Create Free Account
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" size="lg">
                  Sign In to Workspace
                </Button>
              </Link>
              <Link to="/verify-certificate">
                <Button variant="ghost" size="lg" leftIcon={<Award className="h-4 w-4" />}>
                  Verify a Certificate
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <ClipboardCheck className="h-5 w-5 text-indigo-600" />,
                title: 'Proctored Assessments',
                desc: 'Timed exam attempts with flag-for-review, multi-format questions, and automated scoring.',
              },
              {
                icon: <Eye className="h-5 w-5 text-emerald-600" />,
                title: 'Real-time Proctoring',
                desc: 'Live SignalR frame monitoring, tab-switch tracking, and snapshot risk scoring.',
              },
              {
                icon: <Radio className="h-5 w-5 text-amber-600" />,
                title: 'Interactive Live Classes',
                desc: 'Real-time instructor chat, raised hands, live polls, and progress-tracked video lessons.',
              },
              {
                icon: <Award className="h-5 w-5 text-sky-600" />,
                title: 'Verifiable Certificates',
                desc: 'Instant result publication, manual grading workflows, and public verification codes.',
              },
            ].map((feat) => (
              <Card key={feat.title}>
                <CardBody>
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                    {feat.icon}
                  </div>
                  <h2 className="text-base font-bold">{feat.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {feat.desc}
                  </p>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>

        {(featuredCourses.length > 0 || series.length > 0) && (
          <section className="border-t border-slate-200/80 bg-white py-14 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
              {featuredCourses.length > 0 && (
                <div>
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold sm:text-2xl">Available Courses</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Live courses published on the platform
                      </p>
                    </div>
                    <Link to="/login" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
                      Sign in to enroll →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {featuredCourses.map((course) => (
                      <Card key={course.courseId} className="flex flex-col justify-between">
                        <CardBody>
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="primary">
                              <BookOpen className="h-3 w-3" />
                              {course.courseId}
                            </Badge>
                            <span className="text-xs font-semibold text-emerald-600">
                              {formatCoins(course.coursePrice)}
                            </span>
                          </div>
                          <h3 className="mt-3 text-base font-bold">{course.title}</h3>
                          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                            {course.description || 'Structured curriculum with guided sections and lessons.'}
                          </p>
                          <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                            <span>{course.sections.length} sections</span>
                            <span>{course.enrollmentCount} enrolled</span>
                          </div>
                        </CardBody>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {series.length > 0 && (
                <div>
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold sm:text-2xl">Exam Series Bundles</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Curated practice and certification exam tracks
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {series.slice(0, 3).map((item) => (
                      <Card key={item.seriesId}>
                        <CardBody>
                          <div className="flex items-center justify-between">
                            <Badge variant="info">
                              <Layers className="h-3 w-3" />
                              {item.seriesId}
                            </Badge>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                              {formatCoins(item.price)}
                            </span>
                          </div>
                          <h3 className="mt-3 text-base font-bold">{item.title}</h3>
                          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                            {item.description || 'Comprehensive multi-exam test series.'}
                          </p>
                          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {item.examIds.length} linked exams
                          </p>
                        </CardBody>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
