import { AlertCircle, RefreshCw, ServerCrash } from 'lucide-react';
import { extractApiError } from '@/lib/utils';
import { Button } from './Button';

interface ErrorBannerProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}

export function ErrorBanner({ error, title = 'Unable to load data', onRetry }: ErrorBannerProps) {
  const parsed = extractApiError(error);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-rose-900 sm:flex-row sm:items-center sm:justify-between dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
      <div className="flex items-start gap-3">
        {parsed.isServiceUnavailable ? (
          <ServerCrash className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
        ) : (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
        )}
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-xs opacity-90">{parsed.message}</p>
          {parsed.details && parsed.details.length > 1 && (
            <ul className="mt-1.5 list-disc pl-4 text-xs opacity-85">
              {parsed.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          className="shrink-0 self-start sm:self-center"
        >
          Retry
        </Button>
      )}
    </div>
  );
}
