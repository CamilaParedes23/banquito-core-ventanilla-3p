import { config } from '../config/env';
import { SessionService } from './sessionService';
import { generateUuid } from '../utils/formatters';

export class ApiError extends Error {
  constructor(
    public status: number,
    public statusText: string,
    public body?: any,
    public correlationId?: string,
  ) {
    super(statusText || `Error HTTP ${status}`);
    this.name = 'ApiError';
  }
}


const inFlightGetRequests = new Map<string, Promise<unknown>>();

interface RequestOptions {
  idempotencyKey?: string;
  contentType?: string;
  timeoutMs?: number;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function buildHeaders(options: RequestOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': options.contentType || 'application/json',
    'X-Correlation-Id': generateUuid(),
    ...options.headers,
  };

  const token = SessionService.token();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  return headers;
}

async function parseBody(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return text; }
}

async function request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs || config.requestTimeoutMs);
  if (options.signal) options.signal.addEventListener('abort', () => controller.abort(), { once: true });

  try {
    const response = await fetch(`${config.apiBaseUrl}${path}`, {
      method,
      headers: buildHeaders(options),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    const parsed = await parseBody(response);
    const correlationId = response.headers.get('X-Correlation-Id') || undefined;

    if (!response.ok) {
      if (response.status === 401) {
        SessionService.clear();
        window.dispatchEvent(new CustomEvent('banquito:session-expired'));
      }
      const message = parsed?.message || parsed?.error || parsed?.title || response.statusText || 'No se pudo completar la operación';
      throw new ApiError(response.status, message, parsed, correlationId);
    }

    if (parsed && typeof parsed === 'object' && 'success' in parsed && 'data' in parsed) {
      if (!parsed.success) throw new ApiError(response.status, parsed.message || 'Error del servidor', parsed.data, correlationId);
      return parsed.data as T;
    }
    return parsed as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(408, 'La solicitud tardó demasiado. Verifique el estado del Core e intente nuevamente.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function withParams(path: string, params?: Record<string, unknown>): string {
  if (!params) return path;
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const get = <T>(path: string, params?: Record<string, unknown>, options?: RequestOptions): Promise<T> => {
  const resolvedPath = withParams(path, params);
  if (options) return request<T>('GET', resolvedPath, undefined, options);

  const requestKey = `${SessionService.token() || 'anonymous'}:${resolvedPath}`;
  const existing = inFlightGetRequests.get(requestKey);
  if (existing) return existing as Promise<T>;

  const pending = request<T>('GET', resolvedPath)
    .finally(() => inFlightGetRequests.delete(requestKey));
  inFlightGetRequests.set(requestKey, pending);
  return pending;
};
export const post = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('POST', path, body, options);
export const put = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('PUT', path, body, options);
export const patch = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('PATCH', path, body, options);
export const del = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('DELETE', path, body, options);
