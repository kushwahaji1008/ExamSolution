import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  GraduationCap,
  HelpCircle,
  Layers,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const publicNavLinks = [
  { to: '/courses', label: 'Courses', icon: BookOpen, iconClass: 'text-indigo-600 dark:text-indigo-400' },
  { to: '/exams', label: 'Exam Series', icon: Layers, iconClass: 'text-sky-600 dark:text-sky-400' },
  { to: '/verify-certificate', label: 'Verify Certificate', icon: ShieldCheck, iconClass: 'text-emerald-600 dark:text-emerald-400' },
  { to: '/contact', label: 'Contact & Requests', icon: HelpCircle, iconClass: 'text-amber-600 dark:text-amber-400' },
];

export function PublicHeader() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="truncate text-base font-bold tracking-tight sm:text-lg">ExamSolution</span>
        </Link>

        <nav aria-label="Public Navigation" className="hidden items-center gap-1 md:flex">
          {publicNavLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                  )
                }
              >
                <Icon className={cn('h-3.5 w-3.5', item.iconClass)} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {isAuthenticated ? (
            <Link to="/dashboard">
              <Button variant="primary" size="sm" className="h-10 px-3 sm:h-8">
                Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="outline" size="sm" className="h-10 px-2.5 sm:h-8 sm:px-3">
                  Sign in
                </Button>
              </Link>
              <Link to="/register" className="hidden sm:inline-flex">
                <Button variant="primary" size="sm" className="px-3">
                  Get Started
                </Button>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 md:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-16 z-20 bg-slate-950/35 backdrop-blur-[1px] md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            aria-label="Mobile Public Navigation"
            className="relative z-30 border-t border-slate-200/80 bg-white px-3 py-3 shadow-lg md:hidden dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="space-y-1">
              {publicNavLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
                      )
                    }
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', item.iconClass)} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            {!isAuthenticated && (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:hidden dark:border-slate-800">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </div>
            )}
          </nav>
        </>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-8 text-sm text-slate-600 sm:py-10 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="min-w-0">
          <p className="font-bold text-slate-900 dark:text-white">ExamSolution Learning &amp; Assessment Platform</p>
          <p className="mt-1 text-xs leading-relaxed">
            Proctored online exams, structured courses, exam series bundles, live classes, and verified credentials.
          </p>
        </div>
        <nav aria-label="Footer Links" className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium">
          <Link to="/courses" className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400">
            Courses
          </Link>
          <Link to="/exams" className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400">
            Exam Series
          </Link>
          <Link to="/verify-certificate" className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400">
            Verify Certificate
          </Link>
          <Link to="/contact" className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400">
            Contact Us / Request Course
          </Link>
          <Link to="/register" className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400">
            Register
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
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
