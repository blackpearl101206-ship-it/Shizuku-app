import { useEffect, useState } from 'react';

export const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;

export function isDeviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init?.signal;

  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return fetch(input, {
    ...init,
    signal: controller.signal,
  })
    .catch((error: unknown) => {
      if (timedOut) {
        const timeoutError = new Error(
          `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please check your connection and try again.`
        );
        timeoutError.name = 'TimeoutError';
        throw timeoutError;
      }
      throw error;
    })
    .finally(() => {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    });
}

export function getNetworkErrorMessage(error: unknown, fallback: string): string {
  if (isDeviceOffline()) {
    return 'No internet connection. Please check your network and try again.';
  }

  const err = error as { name?: string; code?: string; message?: string; status?: number } | null;
  const name = typeof err?.name === 'string' ? err.name : '';
  const code = typeof err?.code === 'string' ? err.code.toLowerCase() : '';
  const rawMessage = typeof err?.message === 'string' ? err.message.trim() : '';
  const lowerMessage = rawMessage.toLowerCase();

  if (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    lowerMessage.includes('timed out') ||
    lowerMessage.includes('timeout')
  ) {
    return 'Connection timed out. Your network may be slow — please try again.';
  }

  if (
    lowerMessage.includes('failed to fetch') ||
    lowerMessage.includes('networkerror') ||
    lowerMessage.includes('network request failed') ||
    lowerMessage.includes('load failed') ||
    code === 'unavailable'
  ) {
    return 'Unable to reach the server. Please check your internet connection and try again.';
  }

  if (code === 'permission-denied' || lowerMessage.includes('permission_denied')) {
    return 'Access denied by server security rules.';
  }

  if (typeof err?.status === 'number' && err.status >= 500) {
    return 'The server is temporarily unavailable. Please try again in a moment.';
  }

  if (typeof err?.status === 'number' && err.status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }

  return rawMessage || fallback;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() => !isDeviceOffline());

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
