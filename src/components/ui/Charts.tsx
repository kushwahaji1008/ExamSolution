import { useState } from 'react';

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
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="w-full">
      <div className="flex items-end gap-2 sm:gap-3" style={{ height }}>
        {data.map((item, idx) => {
          const pct = Math.max(4, Math.round((item.value / max) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={`${item.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            >
              {isHovered && (
                <div className="pointer-events-none absolute -top-8 z-10 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md whitespace-nowrap dark:bg-slate-700">
                  {item.label}: {item.value}
                  {unit}
                </div>
              )}
              <div className="flex h-full w-full items-end">
                <div
                  className="w-full rounded-t-lg transition-all duration-300"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: item.color ?? (isHovered ? '#4338ca' : '#4f46e5'),
                  }}
                />
              </div>
              <span className="max-w-full truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </span>
            </div>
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
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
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

      <div className="w-full flex-1 space-y-2">
        {segments.map((seg, idx) => (
          <div key={`${seg.label}-${idx}`} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: seg.color ?? '#4f46e5' }}
              />
              <span className="text-slate-600 dark:text-slate-300">{seg.label}</span>
            </div>
            <span className="font-semibold text-slate-900 dark:text-white">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
