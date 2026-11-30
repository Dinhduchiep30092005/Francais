import { useEffect, useState } from 'react';
import type { DataIndex } from './types';

const cache = new Map<string, Promise<unknown>>();

function fetchJson<T>(path: string): Promise<T> {
  let request = cache.get(path);
  if (!request) {
    request = fetch(`/${path}`).then((response) => {
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return response.json();
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return request as Promise<T>;
}

export function useJson<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; failed?: boolean }>({ path });

  useEffect(() => {
    let active = true;
    fetchJson<T>(path).then(
      (data) => active && setState({ path, data }),
      (error) => {
        console.error(error);
        if (active) setState({ path, failed: true });
      },
    );
    return () => {
      active = false;
    };
  }, [path]);

  return state.path === path ? state : { path, data: undefined, failed: false };
}

export const useIndex = () => useJson<DataIndex>('data/index.json');
