import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import {
  BookOpen,
  GraduationCap,
  HelpCircle,
  Layers,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';

export function PublicHeader() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm sm:h-9 sm:w-9">
            <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <span className="truncate text-base font-bold tracking-tight sm:text-lg">ExamSolution</span>
        </Link>

        <nav aria-label="Public Navigation" className="hidden items-center gap-1 md:flex">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
            Courses
          </Link>
          <Link
            to="/exams"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Layers className="h-3.5 w-3.5 text-sky-600" />
            Exam Series
          </Link>
          <Link
            to="/verify-certificate"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Verify Certificate
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
            Contact &amp; Requests
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {isAuthenticated ? (
            <Link to="/dashboard">
              <Button variant="primary" size="sm">
                Dashboard
              </Button>
            </Link>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-10 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-bold text-slate-900 dark:text-white">ExamSolution Learning &amp; Assessment Platform</p>
          <p className="mt-1 text-xs">
            Proctored online exams, structured courses, exam series bundles, live classes, and verified credentials.
          </p>
        </div>
        <nav aria-label="Footer Links" className="flex flex-wrap gap-4 text-xs font-medium">
          <Link to="/courses" className="hover:text-indigo-600">
            Courses
          </Link>
          <Link to="/exams" className="hover:text-indigo-600">
            Exam Series
          </Link>
          <Link to="/verify-certificate" className="hover:text-indigo-600">
            Verify Certificate
          </Link>
          <Link to="/contact" className="hover:text-indigo-600">
            Contact Us / Request Course
          </Link>
          <Link to="/register" className="hover:text-indigo-600">
            Register
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children ?? <Outlet />}
      </main>
      <PublicFooter />
    </div>
  );
}

export function PublicOrAppShell() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <AppShell />;
  }
  return <PublicShell />;
}
