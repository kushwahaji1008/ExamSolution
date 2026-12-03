import { useEffect } from 'react';

interface SeoHeadProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  noIndex?: boolean;
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function upsertMeta(attrName: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function SeoHead({
  title,
  description,
  keywords,
  canonicalPath,
  ogType = 'website',
  ogImage = '/og-image.svg',
  noIndex = false,
  structuredData,
}: SeoHeadProps) {
  const serializedLd = structuredData ? JSON.stringify(structuredData) : '';

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const origin = window.location.origin;
    const cleanPath = canonicalPath ?? window.location.pathname;
    const canonicalUrl = cleanPath.startsWith('http') ? cleanPath : `${origin}${cleanPath}`;
    const absoluteImage = ogImage.startsWith('http') ? ogImage : `${origin}${ogImage}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    if (keywords) {
      upsertMeta('name', 'keywords', keywords);
    }
    upsertMeta(
      'name',
      'robots',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
    upsertCanonical(canonicalUrl);

    // Open Graph
    upsertMeta('property', 'og:site_name', 'ExamSolution');
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', absoluteImage);

    // Twitter Card
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', absoluteImage);

    // Dynamic JSON-LD Structured Data
    const existingScripts = document.head.querySelectorAll('script[data-dynamic-seo-ld="true"]');
    existingScripts.forEach((s) => s.remove());

    if (serializedLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-dynamic-seo-ld', 'true');
      script.textContent = serializedLd;
      document.head.appendChild(script);
    }

    return () => {
      const stale = document.head.querySelectorAll('script[data-dynamic-seo-ld="true"]');
      stale.forEach((s) => s.remove());
    };
  }, [title, description, keywords, canonicalPath, ogType, ogImage, noIndex, serializedLd]);

  return null;
}
