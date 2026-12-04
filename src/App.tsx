import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Analytics } from '@vercel/analytics/react';
import { queryClient } from '@/lib/queryClient';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { AuthProvider } from '@/context/AuthContext';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { AppShell } from '@/components/layouts/AppShell';
import { PublicOrAppShell } from '@/components/layouts/PublicShell';
import { ProtectedRoute } from '@/components/routing/ProtectedRoute';
import { RoleRoute } from '@/components/routing/RoleRoute';
import { UserRole } from '@/types/auth.types';

import { LandingPage } from '@/pages/public/LandingPage';
import { VerifyCertificatePage } from '@/pages/public/VerifyCertificatePage';
import { ContactUsPage } from '@/pages/contact/ContactUsPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { CoursesPage } from '@/pages/courses/CoursesPage';
import { CourseDetailPage } from '@/pages/courses/CourseDetailPage';
import { VideoCoursesPage } from '@/pages/videos/VideoCoursesPage';
import { VideoCoursePlayerPage } from '@/pages/videos/VideoCoursePlayerPage';
import { LiveClassesPage } from '@/pages/live/LiveClassesPage';
import { LiveClassRoomPage } from '@/pages/live/LiveClassRoomPage';
import { ExamsPage } from '@/pages/exams/ExamsPage';
import { ExamSeriesDetailPage } from '@/pages/exams/ExamSeriesDetailPage';
import { ExamDetailPage } from '@/pages/exams/ExamDetailPage';
import { ExamBuilderPage } from '@/pages/exams/ExamBuilderPage';
import { ExamAttemptPage } from '@/pages/exams/ExamAttemptPage';
import { QuestionBankPage } from '@/pages/questions/QuestionBankPage';
import { ResultsPage } from '@/pages/results/ResultsPage';
import { ResultDetailPage } from '@/pages/results/ResultDetailPage';
import { RankPage } from '@/pages/results/RankPage';
import { ProctoringPage } from '@/pages/proctoring/ProctoringPage';
import { AnalyticsPage } from '@/pages/analytics/AnalyticsPage';
import { WalletPage } from '@/pages/wallet/WalletPage';
import { NotificationsPage } from '@/pages/notifications/NotificationsPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const STAFF_ROLES = [UserRole.Teacher, UserRole.Admin, UserRole.SuperAdmin];
const ADMIN_ROLES = [UserRole.Admin, UserRole.SuperAdmin];

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/verify-certificate" element={<VerifyCertificatePage />} />
                  <Route path="/verify-certificate/:code" element={<VerifyCertificatePage />} />

                  {/* Publicly Indexable Catalog & Contact Pages (uses AppShell when signed in, PublicShell when browsing publicly) */}
                  <Route element={<PublicOrAppShell />}>
                    <Route path="/courses" element={<CoursesPage />} />
                    <Route path="/courses/:courseId" element={<CourseDetailPage />} />
                    <Route path="/exams" element={<ExamsPage />} />
                    <Route path="/exams/series/:seriesId" element={<ExamSeriesDetailPage />} />
                    <Route path="/contact" element={<ContactUsPage />} />
                  </Route>

                  {/* Authenticated Routes */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/dashboard" element={<DashboardPage />} />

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

                      {/* Teacher & Admin Routes */}
                      <Route element={<RoleRoute allowedRoles={STAFF_ROLES} />}>
                        <Route path="/exams/new" element={<ExamBuilderPage />} />
                        <Route path="/exams/:examId/edit" element={<ExamBuilderPage />} />
                        <Route path="/question-bank" element={<QuestionBankPage />} />
                        <Route path="/proctoring" element={<ProctoringPage />} />
                      </Route>

                      {/* Admin & SuperAdmin Routes */}
                      <Route element={<RoleRoute allowedRoles={ADMIN_ROLES} />}>
                        <Route path="/admin/users" element={<AdminUsersPage />} />
                      </Route>
                    </Route>
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
                <Analytics />
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
