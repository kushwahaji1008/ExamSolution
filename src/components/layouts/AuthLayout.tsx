import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ShieldCheck, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="relative flex min-h-dvh flex-col justify-between bg-slate-50 px-3 py-6 sm:px-6 sm:py-8 lg:px-8 dark:bg-slate-950">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-96 w-[720px] -translate-x-1/2 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/30">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            ExamSolution
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            to="/verify-certificate"
            className="hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 sm:inline-flex dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Verify Certificate
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto my-6 w-full max-w-md sm:my-8">
        <div className="mb-5 text-center sm:mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
          {children}
        </div>
      </main>

      <footer className="relative z-10 space-y-2 text-center text-xs text-slate-400 dark:text-slate-500">
        <div className="sm:hidden">
          <Link
            to="/verify-certificate"
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Verify Digital Certificate
          </Link>
        </div>
        <p>ExamSolution Academic &amp; Proctored Assessment Suite</p>
      </footer>
    </div>
  );
}
