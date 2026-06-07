const DEFAULT_BACKEND_PORT = import.meta.env.VITE_BACKEND_PORT || '4000';

function normalizeBase(url) {
  return url.replace(/\/+$/, '');
}

export function getApiBaseUrl() {
  const explicit = import.meta.env.VITE_API_BASE_URL;
  if (explicit) return normalizeBase(explicit);

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const protocol = window.location.protocol || 'http:';
    return `${protocol}//${window.location.hostname}:${DEFAULT_BACKEND_PORT}`;
  }

  return `http://localhost:${DEFAULT_BACKEND_PORT}`;
}

