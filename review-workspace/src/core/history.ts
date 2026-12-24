export interface HistoryStacks<T> {
  past: T[];
  future: T[];
  lastCoalesceKey: string | null;
  lastCoalesceAt: number;
}

export function createEmptyHistory<T>(): HistoryStacks<T> {
  return { past: [], future: [], lastCoalesceKey: null, lastCoalesceAt: 0 };
}

export function pushHistory<T>(
  stacks: HistoryStacks<T>,
  snapshot: T,
  options: { max?: number; coalesceKey?: string; coalesceMs?: number } = {},
): HistoryStacks<T> {
  const max = options.max ?? 50;
  const now = Date.now();
  const coalesceMs = options.coalesceMs ?? 900;
  if (
    options.coalesceKey &&
    stacks.lastCoalesceKey === options.coalesceKey &&
    now - stacks.lastCoalesceAt < coalesceMs &&
    stacks.past.length > 0
  ) {
    return { ...stacks, lastCoalesceAt: now, future: [] };
  }
  const nextPast = [...stacks.past, structuredClone(snapshot)];
  if (nextPast.length > max) nextPast.shift();
  return {
    past: nextPast,
    future: [],
    lastCoalesceKey: options.coalesceKey ?? null,
    lastCoalesceAt: now,
  };
}

export function stepUndo<T>(stacks: HistoryStacks<T>, current: T): { stacks: HistoryStacks<T>; value: T } | null {
  if (stacks.past.length === 0) return null;
  const nextPast = stacks.past.slice(0, -1);
  const value = stacks.past[stacks.past.length - 1]!;
  return {
    stacks: {
      past: nextPast,
      future: [...stacks.future, structuredClone(current)],
      lastCoalesceKey: null,
      lastCoalesceAt: 0,
    },
    value: structuredClone(value),
  };
}

export function stepRedo<T>(stacks: HistoryStacks<T>, current: T): { stacks: HistoryStacks<T>; value: T } | null {
  if (stacks.future.length === 0) return null;
  const nextFuture = stacks.future.slice(0, -1);
  const value = stacks.future[stacks.future.length - 1]!;
  return {
    stacks: {
      past: [...stacks.past, structuredClone(current)],
      future: nextFuture,
      lastCoalesceKey: null,
      lastCoalesceAt: 0,
    },
    value: structuredClone(value),
  };
}
