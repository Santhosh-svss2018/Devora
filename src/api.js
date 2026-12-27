/**
 * Centralized API & Git URL helper for DEVORA frontend.
 *
 * In local dev, VITE_API_URL is empty so relative `/api` and `/git` paths
 * flow through Vite's dev proxy to http://localhost:4000.
 * In production, set VITE_API_URL (e.g. https://api.devora.up.railway.app).
 */
export const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const API_BASE = `${API_URL}/api`;

export function apiUrl(path = '') {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export function gitCloneUrl(owner, repo) {
  const base = API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/git/${owner}/${repo}.git`;
}
