import { Info } from 'lucide-react';

export function BackendNotice({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="text-xs leading-relaxed">
        <span className="font-semibold">{title}: </span>
        <span>{message}</span>
      </div>
    </div>
  );
}
