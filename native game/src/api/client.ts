import { apiLog } from './apiLog';
import { API_URL } from './serverUrl';

/** A sleeping server on the free plan needs about a minute to wake up. */
const WAKE_UP_MS = 70_000;

/** `code` is the server's word for what went wrong; 'OFFLINE' = no answer at all. */
export class ApiError extends Error {
  constructor(public code: string, public status = 0, public data?: unknown) {
    super(code);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT';
  body?: object;
  token?: string;
  timeoutMs?: number;
}

/** One call to the server. Gives back `data`, or throws an ApiError. */
export async function request<T>(path: string, { method = 'GET', body, token, timeoutMs = WAKE_UP_MS }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  const start = Date.now();
  const call = `${method} ${path.split('?')[0]}`;
  let status = 0;
  let id = '-'; // the same id is in the server's log
  let answer: { success?: boolean; code?: string; data?: T } | null = null;
  try {
    const res = await fetch(API_URL + path, { method, headers, body: body && JSON.stringify(body), signal: stop.signal });
    status = res.status;
    id = res.headers?.get('x-request-id') ?? '-';
    answer = await res.json();
  } catch (err) {
    const why = stop.signal.aborted ? `no answer in ${timeoutMs / 1000}s` : status ? `no JSON, status ${status}` : `can not reach ${API_URL}`;
    apiLog(`OFFLINE ${call} ${Date.now() - start}ms: ${why}`, err);
    // no answer, or a page of the host instead of ours (while the server starts or is down)
    throw new ApiError('OFFLINE', status);
  } finally {
    clearTimeout(timer);
  }
  const ok = !!answer?.success && answer.data !== undefined;
  apiLog(`${ok ? 'OK' : 'FAIL'} ${id} ${call} ${status} ${Date.now() - start}ms`, ok ? { sent: body, got: answer?.data } : { sent: body, answer });
  if (!answer?.success || answer.data === undefined) throw new ApiError(answer?.code ?? 'SERVER_ERROR', status, answer?.data);
  return answer.data;
}
