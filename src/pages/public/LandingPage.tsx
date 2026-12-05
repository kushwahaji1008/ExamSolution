import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  HelpCircle,
  Layers,
  Radio,
  Trophy,
} from 'lucide-react';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { useAuth } from '@/context/AuthContext';
import { formatCoins } from '@/lib/utils';
import { CourseStatus } from '@/types/course.types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody } from '@/components/ui/Card';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { PublicFooter, PublicHeader } from '@/components/layouts/PublicShell';
import { SeoHead } from '@/components/seo/SeoHead';

const faqItems = [
  {
    q: 'How do I access exams on ExamSolution?',
    a: 'Exams are organized exclusively inside Courses and Exam Series. Enroll in any Course or Exam Series to unlock all linked assessments.',
  },
  {
    q: 'Where can I check my exam rank and Top 15 performers?',
    a: 'Once an instructor releases exam results, open the Ranks & Top 15 page to view your rank, percentile, and the Top 15 leaderboard for every released exam.',
  },
  {
    q: 'Can I request a new course or exam series?',
    a: 'Yes. Visit the Contact Us & Content Requests page anytime to request a new Course, custom Exam Series, or technical support.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  const { data: courses = [] } = useQuery({
    queryKey: ['courses', 'all', ''],
    queryFn: () => coursesApi.getAll(),
  });

  const { data: series = [] } = useQuery({
    queryKey: ['exam-series', 'all', ''],
    queryFn: () => examsApi.getAllSeries(),
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const publishedCourses = courses.filter((c) => c.status === CourseStatus.Published).slice(0, 3);
  const featuredCourses = publishedCourses.length > 0 ? publishedCourses : courses.slice(0, 3);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SeoHead
        title="ExamSolution — Online Assessment, Courses & Exam Series Platform"
        description="Deliver and attempt secure proctored exams, browse structured courses and mock test series, view Top 15 merit ranks, and verify digital certificates."
        keywords="ExamSolution, online exam platform, mock test series, online courses, exam rank leaderboard, proctored assessments"
        canonicalPath="/"
        structuredData={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'EducationalOrganization',
              name: 'ExamSolution',
              url: typeof window !== 'undefined' ? window.location.origin : 'https://examsolution.com',
              description:
                'Unified learning management, structured course catalog, curated exam series, and proctored examination platform.',
            },
            {
              '@type': 'FAQPage',
              mainEntity: faqItems.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: f.a,
                },
              })),
            },
          ],
        }}
      />

      <PublicHeader />

      <main>
        <section className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="primary" className="mb-4 max-w-full whitespace-normal px-3 py-1 text-center">
              Unified Assessment, Proctoring &amp; Learning Platform
            </Badge>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl dark:text-white">
              Deliver secure exams, courses, exam series, and verified ranks at scale.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-lg dark:text-slate-400">
              Built for universities, academies, and competitive exam aspirants—combining structured
              courses, exam series bundles, AI-assisted proctoring, real-time Top 15 rankings, and instant verification.
            </p>
            <div className="mt-7 flex flex-col items-stretch justify-center gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Link to="/register" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Create Free Account
                </Button>
              </Link>
              <Link to="/courses" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto" leftIcon={<BookOpen className="h-4 w-4" />}>
                  Browse Courses
                </Button>
              </Link>
              <Link to="/exams" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto" leftIcon={<Layers className="h-4 w-4" />}>
                  Explore Exam Series
                </Button>
              </Link>
              <Link to="/contact" className="w-full sm:w-auto">
                <Button variant="ghost" size="lg" className="w-full sm:w-auto" leftIcon={<HelpCircle className="h-4 w-4" />}>
                  Need Help / Request Course
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <ClipboardCheck className="h-5 w-5 text-indigo-600" />,
                title: 'Course & Series Assessments',
                desc: 'Exams are organized directly inside Courses and Exam Series with section-wise negative marking.',
              },
              {
                icon: <Trophy className="h-5 w-5 text-amber-500" />,
                title: 'Ranks & Top 15 Merit List',
                desc: 'Check official student ranks, percentiles, and Top 15 leaderboards upon result release.',
              },
              {
                icon: <Eye className="h-5 w-5 text-emerald-600" />,
                title: 'Real-time Proctoring & PDF Reader',
                desc: 'Protected course material reader, live classes, and webcam/tab-switch risk monitoring.',
              },
              {
                icon: <Award className="h-5 w-5 text-sky-600" />,
                title: 'Verifiable Credentials',
                desc: 'Teacher & admin certificate issuance with instant public authenticity verification codes.',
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
          <section className="border-t border-slate-200/80 bg-white py-12 sm:py-14 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mx-auto max-w-7xl space-y-12 px-3 sm:px-6 lg:px-8">
              {featuredCourses.length > 0 && (
                <div>
                  <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold sm:text-2xl">Featured Courses</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Live courses published on ExamSolution
                      </p>
                    </div>
                    <Link to="/courses" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
                      Search all courses →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {featuredCourses.map((course) => (
                      <Link key={course.courseId} to={`/courses/${course.courseId}`}>
                        <Card className="flex h-full flex-col justify-between overflow-hidden transition-all hover:border-indigo-300 dark:hover:border-indigo-700">
                          <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                            <ThumbnailImage src={course.thumbnailUrl} alt={course.title} kind="course" />
                          </div>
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
                              {course.description || 'Structured curriculum with guided sections and exams.'}
                            </p>
                            <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                              <span>{course.sections.length} sections</span>
                              <span>{course.enrollmentCount} enrolled</span>
                            </div>
                          </CardBody>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {series.length > 0 && (
                <div>
                  <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold sm:text-2xl">Exam Series Bundles</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Open any series to inspect all included mock tests &amp; assessments
                      </p>
                    </div>
                    <Link to="/exams" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
                      Search all exam series →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {series.slice(0, 3).map((item) => (
                      <Link key={item.seriesId} to={`/exams/series/${item.seriesId}`}>
                        <Card className="h-full overflow-hidden transition-all hover:border-indigo-300 dark:hover:border-indigo-700">
                          <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                            <ThumbnailImage src={item.thumbnailUrl} alt={item.title} kind="series" />
                          </div>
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
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* FAQ & Request CTA Section for Search Engine & Student Discovery */}
        <section className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-14 lg:px-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">Frequently Asked Questions</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Everything students and educators need to know about courses, exam series, and rankings.
              </p>
            </div>
            <Link to="/contact">
              <Button variant="outline" leftIcon={<Radio className="h-4 w-4 text-indigo-600" />}>
                Contact Support / Request Course
              </Button>
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {faqItems.map((faq) => (
              <Card key={faq.q}>
                <CardBody>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{faq.q}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {faq.a}
                  </p>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
