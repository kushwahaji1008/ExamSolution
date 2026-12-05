import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Lock,
  Maximize2,
  Minimize2,
  PanelLeft,
  RotateCw,
  ScrollText,
  Search,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { env } from '@/lib/env';
import { resolveYouTubeEmbedUrl } from '@/lib/youtube';
import { CurriculumType, type MediaAccessResponse } from '@/types/course.types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export function resolvePlatformMediaUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${env.apiBaseUrl}${path}`;
}

export function isPdfContent(access: MediaAccessResponse): boolean {
  if (access.itemType === CurriculumType.Document) return true;
  const clean = access.streamUrl.split('?')[0].toLowerCase();
  return clean.endsWith('.pdf');
}

export function isVideoContent(access: MediaAccessResponse): boolean {
  if (access.itemType === CurriculumType.Video) return true;
  return Boolean(resolveYouTubeEmbedUrl(access.streamUrl));
}

interface ProtectedPdfCanvasViewerProps {
  streamUrl: string;
  watermarkText?: string;
}

type ZoomMode = 'fit-width' | 'fit-page' | number;

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  scale,
  rotation,
  watermarkText,
  scrollRoot,
  eager = false,
  onRegisterEl,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  rotation: number;
  watermarkText?: string;
  scrollRoot: HTMLElement | null;
  eager?: boolean;
  onRegisterEl?: (pageNum: number, el: HTMLDivElement | null) => void;
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(eager);
  const [dims, setDims] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (eager) {
      setInView(true);
      return;
    }
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
        }
      },
      { root: scrollRoot, rootMargin: '500px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager, scrollRoot]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale, rotation });
        const width = Math.floor(viewport.width);
        const height = Math.floor(viewport.height);
        setDims({ width, height });

        if (!inView || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch (err) {
        if ((err as { name?: string })?.name === 'RenderingCancelledException') return;
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, scale, rotation, inView]);

  return (
    <div
      ref={(el) => {
        wrapperRef.current = el;
        onRegisterEl?.(pageNumber, el);
      }}
      data-page-number={pageNumber}
      style={dims ? { minWidth: `${dims.width}px`, minHeight: `${dims.height}px` } : undefined}
      className="relative inline-flex items-center justify-center rounded-md bg-white shadow-lg ring-1 ring-slate-300/70 dark:ring-slate-700"
    >
      <canvas ref={canvasRef} className="block rounded-md bg-white" />
      {watermarkText && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <div className="-rotate-25 select-none text-center text-xs font-semibold tracking-widest text-slate-900/15 uppercase sm:text-sm">
            {watermarkText} · PLATFORM ONLY
          </div>
        </div>
      )}
    </div>
  );
}

export function ProtectedPdfCanvasViewer({
  streamUrl,
  watermarkText,
}: ProtectedPdfCanvasViewerProps) {
  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageElementMap = useRef<Map<number, HTMLDivElement>>(new Map());

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [numPages, setNumPages] = useState(0);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number } | null>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 820,
    height: 640,
  });
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [rotation, setRotation] = useState(0);
  const [viewMode, setViewMode] = useState<'continuous' | 'single'>('continuous');
  const [sidebarOpen, setSidebarOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageTexts, setPageTexts] = useState<string[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  useEffect(() => {
    const blockShortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setPageNumber((p) => {
          const next = Math.min(numPages || p, p + 1);
          if (viewMode === 'continuous') {
            pageElementMap.current.get(next)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return next;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setPageNumber((p) => {
          const prev = Math.max(1, p - 1);
          if (viewMode === 'continuous') {
            pageElementMap.current.get(prev)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return prev;
        });
      }
    };
    window.addEventListener('keydown', blockShortcuts);
    return () => window.removeEventListener('keydown', blockShortcuts);
  }, [numPages, viewMode]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      setContainerSize({ width: el.clientWidth, height: el.clientHeight });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pdfDoc, sidebarOpen, isFullscreen]);

  useEffect(() => {
    let active = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;

    const loadPdf = async () => {
      setLoading(true);
      setErrorMsg(null);
      setPageNumber(1);
      setPageTexts([]);
      try {
        const isPlatformApiUrl =
          streamUrl.startsWith('/') || streamUrl.startsWith(env.apiBaseUrl);
        if (isPlatformApiUrl) {
          const res = await apiClient.get<ArrayBuffer>(streamUrl, {
            responseType: 'arraybuffer',
          });
          loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(res.data) });
        } else {
          loadingTask = pdfjsLib.getDocument({ url: streamUrl });
        }
        const doc = await loadingTask.promise;
        loadedDoc = doc;
        if (!active) {
          await doc.cleanup();
          await loadingTask.destroy();
          return;
        }
        const firstPage = await doc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1, rotation: 0 });
        if (!active) return;

        setBaseSize({ width: vp.width, height: vp.height });
        setPdfDoc(doc);
        setNumPages(doc.numPages);

        // Extract plain text in background for Find-in-PDF navigation
        const extracted: string[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          if (!active) break;
          try {
            const pg = await doc.getPage(p);
            const content = await pg.getTextContent();
            const text = content.items
              .map((it) => ('str' in it ? it.str : ''))
              .join(' ')
              .replace(/\s+/g, ' ');
            extracted.push(text);
          } catch {
            extracted.push('');
          }
        }
        if (active) setPageTexts(extracted);
      } catch {
        if (active) {
          setErrorMsg(
            'Unable to load this PDF securely inside the platform viewer. Verify your session and course access.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadPdf();

    return () => {
      active = false;
      if (loadedDoc) {
        void loadedDoc.cleanup();
      }
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [streamUrl]);

  const effectiveScale = useMemo(() => {
    if (typeof zoomMode === 'number') return zoomMode;
    if (!baseSize) return 1.15;
    const isQuarterTurn = rotation === 90 || rotation === 270;
    const naturalW = isQuarterTurn ? baseSize.height : baseSize.width;
    const naturalH = isQuarterTurn ? baseSize.width : baseSize.height;
    const availW = Math.max(220, containerSize.width - 24);
    const availH = Math.max(240, containerSize.height - 32);
    if (zoomMode === 'fit-width') {
      return Math.max(0.5, Math.min(2.5, Number((availW / naturalW).toFixed(2))));
    }
    const ratio = Math.min(availW / naturalW, availH / naturalH);
    return Math.max(0.5, Math.min(2.5, Number(ratio.toFixed(2))));
  }, [zoomMode, baseSize, rotation, containerSize]);

  const registerPageEl = useCallback((p: number, el: HTMLDivElement | null) => {
    if (el) pageElementMap.current.set(p, el);
    else pageElementMap.current.delete(p);
  }, []);

  const jumpToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.max(1, Math.min(numPages || 1, targetPage));
      setPageNumber(clamped);
      if (viewMode === 'continuous') {
        pageElementMap.current.get(clamped)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [numPages, viewMode],
  );

  // Sync active page indicator while user scrolls in continuous mode
  const handleScrollSync = () => {
    if (viewMode !== 'continuous' || !scrollContainerRef.current) return;
    const containerTop = scrollContainerRef.current.getBoundingClientRect().top;
    let bestPage = pageNumber;
    let bestDist = Number.POSITIVE_INFINITY;
    pageElementMap.current.forEach((el, pNum) => {
      const rect = el.getBoundingClientRect();
      const dist = Math.abs(rect.top - containerTop - 24);
      if (dist < bestDist) {
        bestDist = dist;
        bestPage = pNum;
      }
    });
    if (bestPage !== pageNumber) {
      setPageNumber(bestPage);
    }
  };

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || pageTexts.length === 0) return [];
    const matches: Array<{ pageNumber: number; snippet: string }> = [];
    pageTexts.forEach((txt, idx) => {
      const lower = txt.toLowerCase();
      const pos = lower.indexOf(q);
      if (pos >= 0) {
        const start = Math.max(0, pos - 30);
        const end = Math.min(txt.length, pos + q.length + 50);
        matches.push({
          pageNumber: idx + 1,
          snippet: `${start > 0 ? '...' : ''}${txt.slice(start, end)}${end < txt.length ? '...' : ''}`,
        });
      }
    });
    return matches;
  }, [searchQuery, pageTexts]);

  useEffect(() => {
    setActiveMatchIdx(0);
    if (searchMatches.length > 0) {
      jumpToPage(searchMatches[0].pageNumber);
    }
  }, [searchMatches, jumpToPage]);

  const toggleFullscreen = async () => {
    if (!viewerContainerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await viewerContainerRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  if (loading) {
    return <Skeleton className="h-[72vh] w-full rounded-xl" />;
  }

  if (errorMsg || !pdfDoc) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-8 text-center text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
        <AlertCircle className="h-6 w-6" />
        <p className="font-semibold">Protected Document Unavailable</p>
        <p className="max-w-md text-xs opacity-90">{errorMsg}</p>
      </div>
    );
  }

  const pageNumbers = Array.from({ length: numPages }, (_, i) => i + 1);

  return (
    <div
      ref={viewerContainerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="flex select-none flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950 print:hidden"
    >
      {/* Desktop Reader Toolbar (No Download / Print / External Open) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={sidebarOpen ? 'secondary' : 'outline'}
            onClick={() => setSidebarOpen((o) => !o)}
            title="Toggle page thumbnails"
            leftIcon={<PanelLeft className="h-3.5 w-3.5" />}
          >
            Pages
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setViewMode((m) => (m === 'continuous' ? 'single' : 'continuous'))}
            title="Switch between Continuous Scroll and Single Page view"
            leftIcon={
              viewMode === 'continuous' ? (
                <ScrollText className="h-3.5 w-3.5" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )
            }
          >
            {viewMode === 'continuous' ? 'Scroll' : 'Single Page'}
          </Button>
          <div className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={pageNumber <= 1}
            onClick={() => jumpToPage(pageNumber - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number(pageInput);
              if (!Number.isNaN(parsed)) jumpToPage(parsed);
            }}
            className="inline-flex items-center gap-1 text-xs"
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = Number(pageInput);
                if (!Number.isNaN(parsed)) jumpToPage(parsed);
                else setPageInput(String(pageNumber));
              }}
              className="h-7 w-11 rounded-lg border border-slate-200 bg-white px-1.5 text-center text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <span className="font-medium text-slate-500 dark:text-slate-400">/ {numPages}</span>
          </form>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={pageNumber >= numPages}
            onClick={() => jumpToPage(pageNumber + 1)}
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label="Zoom out"
            onClick={() =>
              setZoomMode(Math.max(0.5, Number((effectiveScale - 0.15).toFixed(2))))
            }
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <select
            aria-label="Zoom preset"
            value={typeof zoomMode === 'number' ? 'custom' : zoomMode}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'fit-width' || v === 'fit-page') setZoomMode(v);
              else if (v !== 'custom') setZoomMode(Number(v));
            }}
            className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="fit-width">Fit Width ({Math.round(effectiveScale * 100)}%)</option>
            <option value="fit-page">Fit Page</option>
            <option value="0.75">75%</option>
            <option value="1">100%</option>
            <option value="1.25">125%</option>
            <option value="1.5">150%</option>
            <option value="2">200%</option>
            {typeof zoomMode === 'number' && ![0.75, 1, 1.25, 1.5, 2].includes(zoomMode) && (
              <option value="custom">{Math.round(effectiveScale * 100)}%</option>
            )}
          </select>
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label="Zoom in"
            onClick={() =>
              setZoomMode(Math.min(2.5, Number((effectiveScale + 0.15).toFixed(2))))
            }
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            title="Rotate 90° clockwise"
            onClick={() => setRotation((r) => (r + 90) % 360)}
          >
            <RotateCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="xs"
            variant={searchOpen ? 'secondary' : 'outline'}
            title="Find in PDF (Ctrl+F)"
            onClick={() => setSearchOpen((s) => !s)}
          >
            <Search className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Reader'}
            onClick={() => void toggleFullscreen()}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* Find-in-PDF Bar */}
      {searchOpen && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-1 items-center gap-2">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              autoFocus
              placeholder="Search text inside this PDF..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-7 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {searchQuery.trim() && (
              <span className="font-medium text-slate-500">
                {searchMatches.length === 0
                  ? 'No matches'
                  : `${activeMatchIdx + 1} / ${searchMatches.length} page(s)`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {searchMatches.length > 0 && (
              <>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    const prevIdx =
                      (activeMatchIdx - 1 + searchMatches.length) % searchMatches.length;
                    setActiveMatchIdx(prevIdx);
                    jumpToPage(searchMatches[prevIdx].pageNumber);
                  }}
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    const nextIdx = (activeMatchIdx + 1) % searchMatches.length;
                    setActiveMatchIdx(nextIdx);
                    jumpToPage(searchMatches[nextIdx].pageNumber);
                  }}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Split Workspace: Collapsible Thumbnails + Page Viewport */}
      <div className={`relative flex ${isFullscreen ? 'flex-1' : 'h-[65dvh] sm:h-[74vh]'} overflow-hidden`}>
        {sidebarOpen && (
          <div className="absolute inset-y-0 left-0 z-20 w-40 shrink-0 space-y-2.5 overflow-y-auto border-r border-slate-200 bg-slate-50 p-2.5 shadow-lg md:static md:w-44 md:shadow-none dark:border-slate-800 dark:bg-slate-900">
            {pageNumbers.map((pNum) => {
              const active = pNum === pageNumber;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => {
                    jumpToPage(pNum);
                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                      setSidebarOpen(false);
                    }
                  }}
                  className={
                    active
                      ? 'flex w-full cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-indigo-600 bg-indigo-50/70 p-1.5 dark:border-indigo-500 dark:bg-indigo-950/40'
                      : 'flex w-full cursor-pointer flex-col items-center gap-1 rounded-lg border border-transparent p-1.5 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }
                >
                  <div className="pointer-events-none overflow-hidden rounded shadow-xs">
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={pNum}
                      scale={0.18}
                      rotation={rotation}
                      scrollRoot={null}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      active ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500'
                    }`}
                  >
                    Page {pNum}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Main Scrollable Reader Canvas Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScrollSync}
          className="relative flex-1 overflow-auto bg-slate-200/85 p-2 sm:p-6 dark:bg-slate-950"
        >
          <div className="flex flex-col items-center gap-5">
            {viewMode === 'continuous' ? (
              pageNumbers.map((pNum) => (
                <PdfPageCanvas
                  key={`${pNum}-${rotation}-${effectiveScale}`}
                  pdfDoc={pdfDoc}
                  pageNumber={pNum}
                  scale={effectiveScale}
                  rotation={rotation}
                  watermarkText={watermarkText}
                  scrollRoot={scrollContainerRef.current}
                  eager={pNum <= 2}
                  onRegisterEl={registerPageEl}
                />
              ))
            ) : (
              <PdfPageCanvas
                key={`${pageNumber}-${rotation}-${effectiveScale}`}
                pdfDoc={pdfDoc}
                pageNumber={pageNumber}
                scale={effectiveScale}
                rotation={rotation}
                watermarkText={watermarkText}
                scrollRoot={null}
                eager
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ProtectedVideoPlayerProps {
  streamUrl: string;
  title?: string;
  watermarkText?: string;
  videoRef?: RefObject<HTMLVideoElement | null>;
  onEnded?: (duration: number) => void;
}

export function ProtectedVideoPlayer({
  streamUrl,
  title,
  watermarkText,
}: ProtectedVideoPlayerProps) {
  const embedUrl = useMemo(() => resolveYouTubeEmbedUrl(streamUrl), [streamUrl]);

  if (embedUrl) {
    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="relative overflow-hidden rounded-xl bg-slate-950 select-none"
      >
        <iframe
          src={embedUrl}
          title={title || 'Course Video Player'}
          className="aspect-video w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {watermarkText && (
          <div className="pointer-events-none absolute top-3 right-3 rounded-md bg-slate-950/65 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/80 backdrop-blur-xs">
            {watermarkText}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950 p-6 text-center text-sm text-slate-300">
      <AlertCircle className="h-6 w-6 text-amber-400" />
      <p className="font-medium text-white">YouTube Video Required</p>
      <p className="max-w-md text-xs text-slate-400">
        This platform plays embedded YouTube videos only. Self-hosted video files are disabled.
      </p>
    </div>
  );
}

interface ProtectedMediaViewerModalProps {
  access: MediaAccessResponse | null;
  onClose: () => void;
}

export function ProtectedMediaViewerModal({ access, onClose }: ProtectedMediaViewerModalProps) {
  if (!access) return null;

  const pdfMode = isPdfContent(access);
  const videoMode = !pdfMode && isVideoContent(access);

  return (
    <Modal
      open={Boolean(access)}
      onClose={onClose}
      title={access.title || 'Course Material Viewer'}
      description="Viewing securely inside ExamSolution Platform — external opening and downloading are disabled."
      size={pdfMode ? 'full' : 'xl'}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
          <Badge variant="info">
            <ShieldCheck className="h-3.5 w-3.5" />
            Platform-Only Protected Stream
          </Badge>
          <Button variant="outline" onClick={onClose}>
            Close Viewer
          </Button>
        </div>
      }
    >
      {pdfMode ? (
        <ProtectedPdfCanvasViewer
          streamUrl={access.streamUrl}
          watermarkText={access.watermarkText}
        />
      ) : videoMode ? (
        <ProtectedVideoPlayer
          streamUrl={access.streamUrl}
          title={access.title}
          watermarkText={access.watermarkText}
        />
      ) : (
        <div className="space-y-3" onContextMenu={(e) => e.preventDefault()}>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <Lock className="h-4 w-4 text-indigo-600" />
            Embedded inside platform workspace
          </div>
          <iframe
            src={resolvePlatformMediaUrl(access.streamUrl)}
            title={access.title}
            sandbox="allow-scripts allow-same-origin allow-forms"
            className="h-[65vh] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-800"
          />
        </div>
      )}
    </Modal>
  );
}
