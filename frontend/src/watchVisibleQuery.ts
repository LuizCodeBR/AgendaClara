import { api } from './api';

interface QueryOptions<T> {
  signal: AbortSignal;
  headers?: HeadersInit;
  autoRefresh?: boolean;
  onData: (result: T) => void;
  onError: (cause: unknown) => void;
}

export function watchVisibleQuery<T>(path: string, { signal, headers, autoRefresh = true, onData, onError }: QueryOptions<T>) {
  let inFlight = false;
  async function load() {
    if (inFlight || signal.aborted) return;
    inFlight = true;
    try {
      const result = await api<T>(path, { headers, signal });
      if (!signal.aborted) onData(result);
    } catch (cause) {
      if (!signal.aborted) onError(cause);
    } finally {
      inFlight = false;
    }
  }

  if (signal.aborted) return;
  void load();
  if (autoRefresh) scheduleVisibleRefresh(signal, load);
}

export function scheduleVisibleRefresh(signal: AbortSignal, refresh: () => void) {
  function refreshVisible() {
    if (!document.hidden && navigator.onLine) refresh();
  }

  if (signal.aborted) return;
  const timer = window.setInterval(refreshVisible, 10_000);
  document.addEventListener('visibilitychange', refreshVisible);
  signal.addEventListener('abort', () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', refreshVisible);
  }, { once: true });
}
