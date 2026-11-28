const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5099';

export const env = {
  apiBaseUrl: rawBaseUrl.replace(/\/+$/, ''),
  appName: import.meta.env.VITE_APP_NAME ?? 'ExamSolution',
} as const;
