import { Suspense, lazy, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppShell } from '@/components/layouts/AppShell';
import { PublicOrAppShell } from '@/components/layouts/PublicShell';
import { ProtectedRoute } from '@/components/routing/ProtectedRoute';
import { RoleRoute } from '@/components/routing/RoleRoute';
import { UserRole } from '@/types/auth.types';
import { getRolePortalHome } from '@/lib/utils';

// Lazy helper for named module exports (ensures per-page & per-role bundle code splitting)
function lazyNamed<T extends Record<string, unknown>>(
  loader: () => Promise<T>,
  exportName: keyof T,
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType<unknown> };
  });
}

// Public & Auth chunks
const LandingPage = lazyNamed(() => import('@/pages/public/LandingPage'), 'LandingPage');
const VerifyCertificatePage = lazyNamed(() => import('@/pages/public/VerifyCertificatePage'), 'VerifyCertificatePage');
const ContactUsPage = lazyNamed(() => import('@/pages/contact/ContactUsPage'), 'ContactUsPage');
const LoginPage = lazyNamed(() => import('@/pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('@/pages/auth/RegisterPage'), 'RegisterPage');
const VerifyEmailPage = lazyNamed(() => import('@/pages/auth/VerifyEmailPage'), 'VerifyEmailPage');
const ForgotPasswordPage = lazyNamed(() => import('@/pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const NotFoundPage = lazyNamed(() => import('@/pages/NotFoundPage'), 'NotFoundPage');

// Core Shared / Catalog Chunks
const DashboardPage = lazyNamed(() => import('@/pages/dashboard/DashboardPage'), 'DashboardPage');
const CoursesPage = lazyNamed(() => import('@/pages/courses/CoursesPage'), 'CoursesPage');
const CourseDetailPage = lazyNamed(() => import('@/pages/courses/CourseDetailPage'), 'CourseDetailPage');
const VideoCoursesPage = lazyNamed(() => import('@/pages/videos/VideoCoursesPage'), 'VideoCoursesPage');
const VideoCoursePlayerPage = lazyNamed(() => import('@/pages/videos/VideoCoursePlayerPage'), 'VideoCoursePlayerPage');
const LiveClassesPage = lazyNamed(() => import('@/pages/live/LiveClassesPage'), 'LiveClassesPage');
const LiveClassRoomPage = lazyNamed(() => import('@/pages/live/LiveClassRoomPage'), 'LiveClassRoomPage');
const ExamsPage = lazyNamed(() => import('@/pages/exams/ExamsPage'), 'ExamsPage');
const ExamSeriesDetailPage = lazyNamed(() => import('@/pages/exams/ExamSeriesDetailPage'), 'ExamSeriesDetailPage');
const ExamDetailPage = lazyNamed(() => import('@/pages/exams/ExamDetailPage'), 'ExamDetailPage');
const ExamAttemptPage = lazyNamed(() => import('@/pages/exams/ExamAttemptPage'), 'ExamAttemptPage');
const ResultsPage = lazyNamed(() => import('@/pages/results/ResultsPage'), 'ResultsPage');
const ResultDetailPage = lazyNamed(() => import('@/pages/results/ResultDetailPage'), 'ResultDetailPage');
const RankPage = lazyNamed(() => import('@/pages/results/RankPage'), 'RankPage');
const WalletPage = lazyNamed(() => import('@/pages/wallet/WalletPage'), 'WalletPage');
const NotificationsPage = lazyNamed(() => import('@/pages/notifications/NotificationsPage'), 'NotificationsPage');
const ProfilePage = lazyNamed(() => import('@/pages/profile/ProfilePage'), 'ProfilePage');

// Student Portal Chunks
const StudentStudyTrackingPage = lazyNamed(() => import('@/pages/student/StudentStudyTrackingPage'), 'StudentStudyTrackingPage');
const StudentLeaderboardPage = lazyNamed(() => import('@/pages/student/StudentLeaderboardPage'), 'StudentLeaderboardPage');

// Teacher Portal Chunks
const ExamBuilderPage = lazyNamed(() => import('@/pages/exams/ExamBuilderPage'), 'ExamBuilderPage');
const QuestionBankPage = lazyNamed(() => import('@/pages/questions/QuestionBankPage'), 'QuestionBankPage');
const ProctoringPage = lazyNamed(() => import('@/pages/proctoring/ProctoringPage'), 'ProctoringPage');
const AnalyticsPage = lazyNamed(() => import('@/pages/analytics/AnalyticsPage'), 'AnalyticsPage');
const TeacherStudentsPage = lazyNamed(() => import('@/pages/teacher/TeacherStudentsPage'), 'TeacherStudentsPage');
const TeacherConnectionsPage = lazyNamed(() => import('@/pages/teacher/TeacherConnectionsPage'), 'TeacherConnectionsPage');

// Admin Portal Chunks
const AdminUsersPage = lazyNamed(() => import('@/pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminLiveMonitoringPage = lazyNamed(() => import('@/pages/admin/AdminLiveMonitoringPage'), 'AdminLiveMonitoringPage');
const AdminConnectionsPage = lazyNamed(() => import('@/pages/admin/AdminConnectionsPage'), 'AdminConnectionsPage');
const AdminTeachersPage = lazyNamed(() => import('@/pages/admin/AdminTeachersPage'), 'AdminTeachersPage');
const AdminStudentsPage = lazyNamed(() => import('@/pages/admin/AdminStudentsPage'), 'AdminStudentsPage');

// SuperAdmin Portal Chunks
const SuperAdminDashboardPage = lazyNamed(() => import('@/pages/super-admin/SuperAdminDashboardPage'), 'SuperAdminDashboardPage');
const SuperAdminDatabasePage = lazyNamed(() => import('@/pages/super-admin/SuperAdminDatabasePage'), 'SuperAdminDatabasePage');
const SuperAdminSettingsPage = lazyNamed(() => import('@/pages/super-admin/SuperAdminSettingsPage'), 'SuperAdminSettingsPage');
const SuperAdminSecurityPage = lazyNamed(() => import('@/pages/super-admin/SuperAdminSettingsPage'), 'SuperAdminSecurityPage');
const SuperAdminConnectionsAuditPage = lazyNamed(() => import('@/pages/super-admin/SuperAdminSettingsPage'), 'SuperAdminConnectionsAuditPage');

const STAFF_ROLES = [UserRole.Teacher, UserRole.Admin, UserRole.SuperAdmin];
const ADMIN_ROLES = [UserRole.Admin, UserRole.SuperAdmin];
const SUPERADMIN_ROLES = [UserRole.SuperAdmin];

function RouteFallback() {
  return (
    <div className="space-y-4 p-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-44 w-full" />
    </div>
  );
}

function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={getRolePortalHome(user?.role)} replace />;
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    {/* Public & Auth Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/verify-email" element={<VerifyEmailPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/verify-certificate" element={<VerifyCertificatePage />} />
                    <Route path="/verify-certificate/:code" element={<VerifyCertificatePage />} />

                    {/* Publicly Indexable Catalog & Contact */}
                    <Route element={<PublicOrAppShell />}>
                      <Route path="/courses" element={<CoursesPage />} />
                      <Route path="/courses/:courseId" element={<CourseDetailPage />} />
                      <Route path="/exams" element={<ExamsPage />} />
                      <Route path="/exams/series/:seriesId" element={<ExamSeriesDetailPage />} />
                      <Route path="/contact" element={<ContactUsPage />} />
                    </Route>

                    {/* Authenticated Code-Split Workspaces */}
                    <Route element={<ProtectedRoute />}>
                      <Route element={<AppShell />}>
                        <Route path="/dashboard" element={<RoleHomeRedirect />} />

                        {/* 1. Student Portal */}
                        <Route path="/student/dashboard" element={<DashboardPage />} />
                        <Route path="/student/study" element={<StudentStudyTrackingPage />} />
                        <Route path="/student/leaderboard" element={<StudentLeaderboardPage />} />
                        <Route path="/student/courses" element={<CoursesPage />} />
                        <Route path="/student/courses/:courseId" element={<CourseDetailPage />} />
                        <Route path="/student/exam-series" element={<ExamsPage />} />
                        <Route path="/student/exam-series/:seriesId" element={<ExamSeriesDetailPage />} />
                        <Route path="/student/exams" element={<ExamsPage />} />
                        <Route path="/student/results" element={<ResultsPage />} />
                        <Route path="/student/results/:resultId" element={<ResultDetailPage />} />
                        <Route path="/student/videos" element={<VideoCoursesPage />} />
                        <Route path="/student/live-classes" element={<LiveClassesPage />} />

                        {/* 2. Shared Authenticated Routes */}
                        <Route path="/video-classes" element={<VideoCoursesPage />} />
                        <Route path="/video-classes/:courseId" element={<VideoCoursePlayerPage />} />
                        <Route path="/live-classes" element={<LiveClassesPage />} />
                        <Route path="/live-classes/:liveClassId" element={<LiveClassRoomPage />} />
                        <Route path="/exams/:examId" element={<ExamDetailPage />} />
                        <Route path="/exam-attempt/:attemptId" element={<ExamAttemptPage />} />
                        <Route path="/results" element={<ResultsPage />} />
                        <Route path="/results/:resultId" element={<ResultDetailPage />} />
                        <Route path="/ranks" element={<RankPage />} />
                        <Route path="/analytics" element={<AnalyticsPage />} />
                        <Route path="/wallet" element={<WalletPage />} />
                        <Route path="/notifications" element={<NotificationsPage />} />
                        <Route path="/profile" element={<ProfilePage />} />

                        {/* 3. Teacher & Staff Portal */}
                        <Route element={<RoleRoute allowedRoles={STAFF_ROLES} />}>
                          <Route path="/teacher/dashboard" element={<DashboardPage />} />
                          <Route path="/teacher/courses" element={<CoursesPage />} />
                          <Route path="/teacher/courses/:courseId" element={<CourseDetailPage />} />
                          <Route path="/teacher/exams" element={<ExamsPage />} />
                          <Route path="/teacher/exams/new" element={<ExamBuilderPage />} />
                          <Route path="/teacher/exams/:examId/edit" element={<ExamBuilderPage />} />
                          <Route path="/teacher/exam-series/:seriesId" element={<ExamSeriesDetailPage />} />
                          <Route path="/teacher/question-bank" element={<QuestionBankPage />} />
                          <Route path="/teacher/students" element={<TeacherStudentsPage />} />
                          <Route path="/teacher/connections" element={<TeacherConnectionsPage />} />
                          <Route path="/teacher/results" element={<ResultsPage />} />
                          <Route path="/teacher/proctoring" element={<ProctoringPage />} />
                          <Route path="/teacher/analytics" element={<AnalyticsPage />} />

                          {/* Legacy Staff Paths */}
                          <Route path="/exams/new" element={<ExamBuilderPage />} />
                          <Route path="/exams/:examId/edit" element={<ExamBuilderPage />} />
                          <Route path="/question-bank" element={<QuestionBankPage />} />
                          <Route path="/proctoring" element={<ProctoringPage />} />
                        </Route>

                        {/* 4. Admin Portal */}
                        <Route element={<RoleRoute allowedRoles={ADMIN_ROLES} />}>
                          <Route path="/admin/dashboard" element={<DashboardPage />} />
                          <Route path="/admin/live-monitoring" element={<AdminLiveMonitoringPage />} />
                          <Route path="/admin/teachers" element={<AdminTeachersPage />} />
                          <Route path="/admin/connections" element={<AdminConnectionsPage />} />
                          <Route path="/admin/students" element={<AdminStudentsPage />} />
                          <Route path="/admin/users" element={<AdminUsersPage />} />
                        </Route>

                        {/* 5. Super Admin Portal */}
                        <Route element={<RoleRoute allowedRoles={SUPERADMIN_ROLES} />}>
                          <Route path="/super-admin/dashboard" element={<SuperAdminDashboardPage />} />
                          <Route path="/super-admin/admins" element={<AdminUsersPage />} />
                          <Route path="/super-admin/connections" element={<SuperAdminConnectionsAuditPage />} />
                          <Route path="/super-admin/database" element={<SuperAdminDatabasePage />} />
                          <Route path="/super-admin/security" element={<SuperAdminSecurityPage />} />
                          <Route path="/super-admin/settings" element={<SuperAdminSettingsPage />} />
                        </Route>
                      </Route>
                    </Route>

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
