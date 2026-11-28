const ACCESS_TOKEN_KEY = 'es_access_token';
const REFRESH_TOKEN_KEY = 'es_refresh_token';
const REMEMBER_ME_KEY = 'es_remember_me';

function getPrimaryStorage(rememberMe?: boolean): Storage {
  const shouldRemember =
    rememberMe !== undefined
      ? rememberMe
      : localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
  return shouldRemember ? localStorage : sessionStorage;
}

export const tokenStorage = {
  getAccessToken(): string | null {
    return (
      sessionStorage.getItem(ACCESS_TOKEN_KEY) ||
      localStorage.getItem(ACCESS_TOKEN_KEY)
    );
  },

  getRefreshToken(): string | null {
    return (
      sessionStorage.getItem(REFRESH_TOKEN_KEY) ||
      localStorage.getItem(REFRESH_TOKEN_KEY)
    );
  },

  isRemembered(): boolean {
    return localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
  },

  setTokens(token: string, refreshToken: string, rememberMe?: boolean): void {
    const remember = rememberMe ?? this.isRemembered();
    localStorage.setItem(REMEMBER_ME_KEY, String(remember));

    // Clear both storages first so stale tokens never linger
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);

    const target = getPrimaryStorage(remember);
    target.setItem(ACCESS_TOKEN_KEY, token);
    if (refreshToken) {
      target.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  },

  clear(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  decodeExpiry(token: string): number | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as { exp?: number };
      return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
    } catch {
      return null;
    }
  },

  isTokenExpiringSoon(token: string, thresholdMs = 60_000): boolean {
    const expMs = this.decodeExpiry(token);
    if (!expMs) return false;
    return Date.now() >= expMs - thresholdMs;
  },
};
