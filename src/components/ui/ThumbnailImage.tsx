import { useEffect, useState } from 'react';
import { resolvePlatformMediaUrl } from '@/components/media/ProtectedMediaViewer';
import { cn } from '@/lib/utils';

export type ThumbnailKind = 'course' | 'exam' | 'series' | 'video' | 'live';

function buildDefaultSvg(
  fromHex: string,
  toHex: string,
  accentHex: string,
  label: string,
  glyph: string,
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" fill="none">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="640" y2="360" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${fromHex}"/>
      <stop offset="100%" stop-color="${toHex}"/>
    </linearGradient>
    <radialGradient id="r" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(510 70) rotate(130) scale(240)">
      <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${accentHex}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <rect width="640" height="360" fill="url(#r)"/>
  <circle cx="96" cy="296" r="110" fill="#FFFFFF" fill-opacity="0.06"/>
  <rect x="44" y="44" width="64" height="64" rx="16" fill="#FFFFFF" fill-opacity="0.16" stroke="#FFFFFF" stroke-opacity="0.25"/>
  ${glyph}
  <text x="44" y="255" fill="#FFFFFF" fill-opacity="0.88" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14" font-weight="700" letter-spacing="2.2">${label}</text>
  <rect x="44" y="274" width="76" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.45"/>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_THUMBNAILS: Record<ThumbnailKind, string> = {
  course: buildDefaultSvg(
    '#312E81',
    '#4F46E5',
    '#38BDF8',
    'COURSE CURRICULUM',
    '<path d="M62 64h20a6 6 0 0 1 6 6v22a2 2 0 0 0-2-2H62v-26Zm0 0a6 6 0 0 0-6 6v20a4 4 0 0 0 4 4h28" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  exam: buildDefaultSvg(
    '#0F172A',
    '#1E40AF',
    '#60A5FA',
    'ASSESSMENT EXAM',
    '<rect x="64" y="60" width="24" height="32" rx="3" stroke="#FFFFFF" stroke-width="2.5"/><path d="M70 71h12M70 79h12M70 87h7" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>',
  ),
  series: buildDefaultSvg(
    '#4C1D95',
    '#7C3AED',
    '#F472B6',
    'EXAM SERIES BUNDLE',
    '<rect x="61" y="61" width="22" height="24" rx="3" stroke="#FFFFFF" stroke-width="2.5"/><path d="M67 91h20a3 3 0 0 0 3-3V67" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>',
  ),
  video: buildDefaultSvg(
    '#064E3B',
    '#0D9488',
    '#34D399',
    'VIDEO COURSE',
    '<rect x="60" y="63" width="32" height="24" rx="4" stroke="#FFFFFF" stroke-width="2.5"/><path d="M73 70l8 5-8 5V70Z" fill="#FFFFFF"/>',
  ),
  live: buildDefaultSvg(
    '#7F1D1D',
    '#DC2626',
    '#FBBF24',
    'LIVE SESSION',
    '<circle cx="76" cy="76" r="5" fill="#FFFFFF"/><path d="M66 66a14 14 0 0 0 0 20M86 66a14 14 0 0 1 0 20" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>',
  ),
};

export function resolveThumbnailSrc(src?: string | null, kind: ThumbnailKind = 'course'): string {
  const trimmed = src?.trim();
  if (!trimmed) return DEFAULT_THUMBNAILS[kind];
  if (/^(data:|blob:)/i.test(trimmed)) return trimmed;
  return resolvePlatformMediaUrl(trimmed);
}

export function ThumbnailImage({
  src,
  alt,
  kind = 'course',
  className,
}: {
  src?: string | null;
  alt: string;
  kind?: ThumbnailKind;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const effectiveSrc = failed ? DEFAULT_THUMBNAILS[kind] : resolveThumbnailSrc(src, kind);

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('h-full w-full object-cover', className)}
    />
  );
}
