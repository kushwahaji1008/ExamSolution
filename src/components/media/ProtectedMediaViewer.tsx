import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Lock,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { env } from '@/lib/env';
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

function resolveEmbedVideoUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube-nocookie.com/embed/${v}?rel=0&modestbranding=1`;
      if (u.pathname.startsWith('/embed/')) {
        return `https://www.youtube-nocookie.com${u.pathname}?rel=0&modestbranding=1`;
      }
    }
    if (host === 'youtu.be') {
      const id = u.pathname.replace('/', '').trim();
      if (id) return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
    }
    if (host === 'vimeo.com') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
    if (host === 'player.vimeo.com') {
      return trimmed;
    }
    if (host === 'drive.google.com' && u.pathname.includes('/file/d/')) {
      const parts = u.pathname.split('/');
      const idx = parts.indexOf('d');
      if (idx >= 0 && parts[idx + 1]) {
        return `https://drive.google.com/file/d/${parts[idx + 1]}/preview`;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function isPdfContent(access: MediaAccessResponse): boolean {
  if (access.itemType === CurriculumType.Document) return true;
  const clean = access.streamUrl.split('?')[0].toLowerCase();
  return clean.endsWith('.pdf');
}

export function isVideoContent(access: MediaAccessResponse): boolean {
  if (access.itemType === CurriculumType.Video) return true;
  if (resolveEmbedVideoUrl(access.streamUrl)) return true;
  const clean = access.streamUrl.split('?')[0].toLowerCase();
  return ['.mp4', '.webm', '.mov', '.m4v', '.ogg'].some((ext) => clean.endsWith(ext));
}

interface ProtectedPdfCanvasViewerProps {
  streamUrl: string;
  watermarkText?: string;
}

export function ProtectedPdfCanvasViewer({
  streamUrl,
  watermarkText,
}: ProtectedPdfCanvasViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const blockShortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', blockShortcuts);
    return () => window.removeEventListener('keydown', blockShortcuts);
  }, []);

  useEffect(() => {
    let active = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;

    const loadPdf = async () => {
      setLoading(true);
      setErrorMsg(null);
      setPageNumber(1);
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
        setPdfDoc(doc);
        setNumPages(doc.numPages);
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

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale });

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch (err) {
        if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
          setErrorMsg('Failed to render PDF page.');
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, scale]);

  if (loading) {
    return <Skeleton className="h-[60vh] w-full rounded-xl" />;
  }

  if (errorMsg) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-8 text-center text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
        <AlertCircle className="h-6 w-6" />
        <p className="font-semibold">Protected Document Unavailable</p>
        <p className="max-w-md text-xs opacity-90">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="select-none space-y-3 print:hidden"
    >
      {/* Custom PDF Toolbar (No Download / No Print / No External Open) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/70">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
          >
            Prev
          </Button>
          <span className="px-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Page {pageNumber} of {numPages}
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={pageNumber >= numPages}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
          >
            Next
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label="Zoom out"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="w-12 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
            {Math.round(scale * 100)}%
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label="Zoom in"
            onClick={() => setScale((s) => Math.min(2.25, Number((s + 0.25).toFixed(2))))}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Scrollable Watermarked Canvas Container */}
      <div className="relative flex max-h-[68vh] justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-900/5 p-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="relative inline-block shadow-lg">
          <canvas ref={canvasRef} className="block rounded-md bg-white" />
          {watermarkText && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
              <div className="-rotate-25 select-none text-center text-xs font-semibold tracking-widest text-slate-900/15 uppercase sm:text-sm">
                {watermarkText} · PLATFORM ONLY
              </div>
            </div>
          )}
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
  videoRef,
  onEnded,
}: ProtectedVideoPlayerProps) {
  const embedUrl = useMemo(() => resolveEmbedVideoUrl(streamUrl), [streamUrl]);
  const resolvedDirectUrl = useMemo(() => resolvePlatformMediaUrl(streamUrl), [streamUrl]);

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
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="relative overflow-hidden rounded-xl bg-slate-950 select-none print:hidden"
    >
      <video
        ref={videoRef}
        src={resolvedDirectUrl}
        controls
        controlsList="nodownload"
        disablePictureInPicture
        playsInline
        onContextMenu={(e) => e.preventDefault()}
        className="aspect-video w-full"
        onEnded={(e) => {
          const v = e.currentTarget;
          onEnded?.(v.duration || 0);
        }}
      />
      {watermarkText && (
        <div className="pointer-events-none absolute top-3 right-3 rounded-md bg-slate-950/60 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/75 backdrop-blur-xs">
          {watermarkText}
        </div>
      )}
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
      size="xl"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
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
