// A tiny shared value: components that use it redraw when it changes.
import { useSyncExternalStore } from 'react';
export function create<T extends object>(first: T) {
  let s = first;
  const subs = new Set<() => void>();
  const use = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => s, () => s);
  return Object.assign(use, {
    get: () => s,
    set: (v: Partial<T> | ((s: T) => Partial<T>)) => { s = { ...s, ...(typeof v === 'function' ? v(s) : v) }; subs.forEach((f) => f()); },
  });
}
