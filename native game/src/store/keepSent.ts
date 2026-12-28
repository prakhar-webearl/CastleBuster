import { apiLog } from '../api/apiLog';
import { ApiError } from '../api/client';

const RETRY_FIRST_MS = 30 * 1000;
const RETRY_MAX_MS = 10 * 60 * 1000;

interface KeepSentOptions<T> {
  /** What the phone has now. */
  read: () => T;
  send: (body: T) => Promise<void>;
  /** Calls back when `read` may give something new; returns how to stop that. */
  watch: (changed: () => void) => () => void;
  /** Sent this long after the last change, so many changes in a row are one call. */
  waitMs: number;
}

/**
 * Keeps the server's copy of something like the one on the phone. Without a server it is tried
 * again later, always with the newest version; the same thing is never sent twice.
 */
export function keepSent<T>({ read, send, watch, waitMs }: KeepSentOptions<T>) {
  let sent = '';
  let busy = false;
  let on = true;
  let retryMs = RETRY_FIRST_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const sendIn = (ms: number) => {
    clearTimeout(timer);
    if (on) timer = setTimeout(sendNow, ms);
  };
  const sendNow = async () => {
    const body = read();
    const text = JSON.stringify(body);
    if (busy || !on || text === sent) return;
    busy = true;
    let failed = false;
    try {
      await send(body);
    } catch (err) {
      // the server says no to this one: sending it again would not help
      if (!(err instanceof ApiError)) apiLog('ERROR while sending', err);
      failed = !(err instanceof ApiError && (err.code === 'BAD_REQUEST' || err.code === 'BLOCKED'));
    }
    busy = false;
    if (failed) {
      apiLog(`not sent, again in ${retryMs / 1000}s`);
      sendIn(retryMs);
      retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
      return;
    }
    sent = text;
    retryMs = RETRY_FIRST_MS;
    // changed while it was on its way
    if (JSON.stringify(read()) !== text) sendIn(waitMs);
  };

  const unwatch = watch(() => sendIn(waitMs));
  return {
    sendNow,
    stop: () => {
      on = false;
      clearTimeout(timer);
      unwatch();
    },
  };
}
