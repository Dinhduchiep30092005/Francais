import { api } from './api';
import { setStorageListener } from './storage';

// Language, the attempt list and the owner marker are not key-value state on the server.
const SYNCED = /^palier\.(?!lang$|attempts$|userId$)/;
const DEBOUNCE_MS = 800;
const RETRY_MS = 5000;

const pending = new Map<string, string | null>();
let timer: number | undefined;

function schedule(delay: number) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void flushSync(), delay);
}

function send(key: string, value: string | null, keepalive: boolean) {
  const path = `/state/${encodeURIComponent(key)}`;
  return value === null
    ? api(path, { method: 'DELETE', keepalive })
    : api(path, { method: 'PUT', body: { value }, keepalive });
}

export async function flushSync(keepalive = false) {
  window.clearTimeout(timer);
  const batch = [...pending];
  pending.clear();
  const results = await Promise.allSettled(batch.map(([key, value]) => send(key, value, keepalive)));
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      const [key, value] = batch[index];
      console.warn(`[palier] sync failed for ${key}`, result.reason);
      if (!pending.has(key)) pending.set(key, value);
    }
  });
  if (pending.size > 0) schedule(RETRY_MS);
}

export function startSync() {
  setStorageListener((key, value) => {
    if (!SYNCED.test(key)) return;
    pending.set(key, value);
    schedule(DEBOUNCE_MS);
  });
}

export function stopSync() {
  setStorageListener(null);
  window.clearTimeout(timer);
  pending.clear();
}

window.addEventListener('pagehide', () => {
  if (pending.size > 0) void flushSync(true);
});
