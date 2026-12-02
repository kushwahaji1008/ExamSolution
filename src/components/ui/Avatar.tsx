import { useEffect, useState } from 'react';
import { resolvePlatformMediaUrl } from '@/components/media/ProtectedMediaViewer';
import { cn } from '@/lib/utils';

export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass =
    size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-9 w-9 text-xs';

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const trimmed = src?.trim();
  const resolvedSrc = trimmed
    ? /^(data:|blob:)/i.test(trimmed)
      ? trimmed
      : resolvePlatformMediaUrl(trimmed)
    : '';

  if (resolvedSrc && !failed) {
    return (
      <img
        src={resolvedSrc}
        alt={name}
        onError={() => setFailed(true)}
        className={cn('rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700', sizeClass)}
      />
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white',
        sizeClass,
      )}
    >
      {initials || 'U'}
    </div>
  );
}
