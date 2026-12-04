import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ExpandableDescriptionBoxProps {
  text?: string | null;
  fallback?: string;
  label?: string;
  className?: string;
}

/**
 * Displays a bordered description box clamped to 3 lines initially with a
 * "See more / Show less" toggle whenever content overflows or is lengthy.
 */
export function ExpandableDescriptionBox({
  text,
  fallback = 'No description available.',
  label,
  className,
}: ExpandableDescriptionBoxProps) {
  const content = (text ?? '').trim() || fallback;
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [content]);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const measure = () => {
      const hasLongLines = content.split('\n').length > 3 || content.length > 160;
      const overflows = !expanded ? el.scrollHeight > el.clientHeight + 2 : canExpand;
      setCanExpand(overflows || hasLongLines);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [content, expanded, canExpand]);

  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900/70',
        className,
      )}
    >
      {label && (
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {label}
        </p>
      )}
      <p
        ref={textRef}
        className={cn(
          'whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300',
          !expanded && 'line-clamp-3',
        )}
      >
        {content}
      </p>
      {canExpand && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          {expanded ? (
            <>
              Show less <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              See more <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
