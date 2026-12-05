import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}

export function BarChart({
  data,
  height = 200,
  unit = '',
}: {
  data: ChartDatum[];
  height?: number;
  unit?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const max = Math.max(...data.map((d) => d.value), 1);
  const needsHorizontalScroll = data.length > 8;

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div
        className={cn('flex items-end gap-1.5 pt-8 sm:gap-2.5', needsHorizontalScroll && 'min-w-[440px] sm:min-w-0')}
        style={{ height: height + 32 }}
      >
        {data.map((item, idx) => {
          const pct = Math.max(4, Math.round((item.value / max) * 100));
          const isActive = activeIdx === idx;
          const isFirst = idx === 0;
          const isLast = idx === data.length - 1;
          return (
            <button
              key={`${item.label}-${idx}`}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(idx)}
              onBlur={() => setActiveIdx(null)}
              onClick={() => setActiveIdx((prev) => (prev === idx ? null : idx))}
              aria-label={`${item.label}: ${item.value}${unit}`}
              className="group relative flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 text-left focus:outline-none"
            >
              {isActive && (
                <div
                  className={cn(
                    'pointer-events-none absolute -top-7 z-10 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md whitespace-nowrap dark:bg-slate-700',
                    isFirst ? 'left-0' : isLast ? 'right-0' : 'left-1/2 -translate-x-1/2',
                  )}
                >
                  {item.label}: {item.value}
                  {unit}
                </div>
              )}
              <div className="flex h-full w-full items-end">
                <div
                  className="w-full rounded-t-lg transition-all duration-300"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: item.color ?? (isActive ? '#4338ca' : '#4f46e5'),
                  }}
                />
              </div>
              <span className="max-w-full truncate text-[10px] font-medium text-slate-500 sm:text-[11px] dark:text-slate-400">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: ChartDatum[];
  centerLabel: string;
  centerValue: string | number;
}) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="@container w-full">
      <div className="flex flex-col items-center gap-4 @sm:flex-row @sm:gap-5">
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center @sm:h-40 @sm:w-40">
          <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="16"
              className="text-slate-100 dark:text-slate-800"
            />
            {total > 0 &&
              segments.map((seg, i) => {
                const frac = Math.max(0, seg.value) / total;
                const dash = frac * circumference;
                const currentOffset = offset;
                offset += dash;
                return (
                  <circle
                    key={`${seg.label}-${i}`}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={seg.color ?? '#4f46e5'}
                    strokeWidth="16"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-currentOffset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold text-slate-900 dark:text-white">{centerValue}</span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{centerLabel}</span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2">
          {segments.map((seg, idx) => (
            <div key={`${seg.label}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color ?? '#4f46e5' }}
                />
                <span className="truncate text-slate-600 dark:text-slate-300">{seg.label}</span>
              </div>
              <span className="shrink-0 font-semibold text-slate-900 dark:text-white">{seg.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
