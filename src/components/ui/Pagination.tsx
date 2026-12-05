import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalRecords?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, totalRecords, onPageChange }: PaginationProps) {
  if (totalPages <= 1 && !totalRecords) return null;

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row dark:border-slate-800">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Page <span className="font-semibold text-slate-700 dark:text-slate-200">{page}</span> of{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">{Math.max(1, totalPages)}</span>
        {totalRecords !== undefined && (
          <span>
            {' '}
            ({totalRecords.toLocaleString()} total records)
          </span>
        )}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="xs"
          className="h-9 px-3 sm:h-7 sm:px-2.5"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="xs"
          className="h-9 px-3 sm:h-7 sm:px-2.5"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
