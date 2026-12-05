import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SeoHead } from '@/components/seo/SeoHead';

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 p-4 text-center sm:p-6 dark:bg-slate-950">
      <SeoHead
        title="Page Not Found | ExamSolution"
        description="The requested page could not be found on ExamSolution."
        noIndex
      />
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
        <Compass className="h-7 w-7" />
      </div>
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        The route you requested does not exist or has been moved.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/dashboard">
          <Button>Go to Dashboard</Button>
        </Link>
        <Link to="/">
          <Button variant="outline">Home</Button>
        </Link>
      </div>
    </div>
  );
}
