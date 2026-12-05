const explicitBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const isViteDevOrigin =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  window.location.port === '3000';

export const API_BASE_URL: string =
  explicitBase || (isViteDevOrigin ? `${window.location.protocol}//${window.location.hostname}:8000` : '');

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}
