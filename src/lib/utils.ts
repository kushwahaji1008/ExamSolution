import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import axios from 'axios';
import { UserRole } from '@/types/auth.types';
import type { ApiError } from '@/types/common.types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | null, includeTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

export function formatRelativeTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;
  return formatDate(value);
}

export function formatDurationSeconds(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs > 0 ? `${secs}s` : ''}`.trim();
  return `${secs}s`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatCoins(amount: number): string {
  if (amount === 0) return 'Free';
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} Coins`;
}

export function getRoleLabel(role: UserRole | number | string): string {
  switch (Number(role)) {
    case UserRole.Student:
      return 'Student';
    case UserRole.Teacher:
      return 'Teacher';
    case UserRole.Admin:
      return 'Admin';
    case UserRole.SuperAdmin:
      return 'Super Admin';
    default:
      if (typeof role === 'string') return role;
      return 'User';
  }
}

export function isStaffRole(role?: UserRole | number | null): boolean {
  return role === UserRole.Teacher || role === UserRole.Admin || role === UserRole.SuperAdmin;
}

export function isAdminRole(role?: UserRole | number | null): boolean {
  return role === UserRole.Admin || role === UserRole.SuperAdmin;
}

export function isSuperAdminRole(role?: UserRole | number | null): boolean {
  return role === UserRole.SuperAdmin;
}

export function getRolePortalHome(role?: UserRole | number | null): string {
  switch (Number(role)) {
    case UserRole.SuperAdmin:
      return '/super-admin/dashboard';
    case UserRole.Admin:
      return '/admin/dashboard';
    case UserRole.Teacher:
      return '/teacher/dashboard';
    default:
      return '/student/dashboard';
  }
}

/**
 * Strips potentially unsafe script tags/inline event handlers from backend HTML strings
 * before rendering inside sanitized preview containers.
 */
export function sanitizeHtml(html?: string | null): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('script, iframe, object, embed, style').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (attr.name.startsWith('on') || (attr.name === 'href' && attr.value.trim().toLowerCase().startsWith('javascript:'))) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

export function extractApiError(err: unknown, fallback = 'An unexpected error occurred.'): ApiError {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data as Record<string, unknown> | string | undefined;

    if (status === 0) {
      return {
        status: 0,
        message: 'Unable to reach the backend server. Ensure the API server is running.',
        isServiceUnavailable: true,
      };
    }

    if (typeof data === 'string' && data.trim()) {
      const isDiError = data.includes('Unable to resolve service') || data.includes('InvalidOperationException');
      return {
        status,
        message: isDiError
          ? 'This backend endpoint is currently unavailable because a service dependency or integration is not configured on the server.'
          : data.slice(0, 240),
        isServiceUnavailable: status >= 500,
      };
    }

    if (data && typeof data === 'object') {
      const msg = typeof data.message === 'string' ? data.message : undefined;
      const title = typeof data.title === 'string' ? data.title : undefined;
      const errorsObj = data.errors as Record<string, string[] | string> | undefined;
      const details: string[] = [];

      if (errorsObj && typeof errorsObj === 'object') {
        Object.entries(errorsObj).forEach(([field, val]) => {
          if (Array.isArray(val)) {
            val.forEach((v) => details.push(`${field}: ${v}`));
          } else if (typeof val === 'string') {
            details.push(`${field}: ${val}`);
          }
        });
      }

      return {
        status,
        message: msg || (details.length > 0 ? details[0] : title) || fallback,
        details: details.length > 0 ? details : undefined,
        isServiceUnavailable: status >= 500,
      };
    }

    if (status === 401) {
      return { status, message: 'Authentication required or session expired.' };
    }
    if (status === 403) {
      return { status, message: 'You do not have permission to perform this action.' };
    }
    if (status === 404) {
      return { status, message: 'The requested resource was not found.' };
    }

    return { status, message: err.message || fallback, isServiceUnavailable: status >= 500 };
  }

  if (err instanceof Error) {
    return { status: 0, message: err.message || fallback };
  }

  return { status: 0, message: fallback };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
