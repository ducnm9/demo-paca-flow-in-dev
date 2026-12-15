import type { AuthUser, MediaAsset, Project } from './types';
import { translate } from './i18n';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(0, translate('api.unreachable'));
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const data = text ? safeJson(text) : undefined;

  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && 'message' in data
        ? Array.isArray((data as { message: unknown }).message)
          ? (data as { message: string[] }).message.join(', ')
          : String((data as { message: unknown }).message)
        : undefined) ?? res.statusText;
    throw new ApiError(res.status, message);
  }

  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const api = {
  // --- auth ---
  me: () => request<AuthUser>('/auth/me'),
  login: (email: string, password: string) =>
    request<AuthUser>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (email: string, password: string, fullName: string) =>
    request<AuthUser>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, fullName }),
    }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),

  // --- projects ---
  listProjects: () => request<Project[]>('/projects'),
  getProject: (id: string) => request<Project>(`/projects/${id}`),
  createProject: (name: string, timezone?: string) =>
    request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify({ name, ...(timezone ? { timezone } : {}) }),
    }),

  // --- media ---
  listMedia: (projectId: string) => request<MediaAsset[]>(`/projects/${projectId}/media`),
  // Upload, step 1: reserve a MediaAsset + presigned PUT URL.
  requestUpload: (
    projectId: string,
    meta: { filename: string; mimeType: string; fileSize: number },
  ) =>
    request<MediaAsset & { uploadUrl: string }>(`/projects/${projectId}/media/upload-url`, {
      method: 'POST',
      body: JSON.stringify(meta),
    }),
  // Upload, step 2: confirm the bytes landed → SYNCED.
  confirmUpload: (mediaId: string) =>
    request<MediaAsset>(`/media/${mediaId}/uploaded`, { method: 'POST' }),
};

/**
 * PUT a file straight to a presigned storage URL (R2), reporting progress.
 * Uses XHR because fetch has no upload-progress events. The Content-Type must
 * match what the presign was signed with, or R2 rejects the signature.
 */
export function uploadToUrl(
  url: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new ApiError(xhr.status, translate('api.uploadHttp', { status: xhr.status })));
    xhr.onerror = () => reject(new ApiError(0, translate('api.uploadNetwork')));
    xhr.send(file);
  });
}
