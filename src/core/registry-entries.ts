import type { Diagnostic } from "./validation/types.js";

const BATCH_SIZE = 8;

// Keep file reads bounded and publish entries and diagnostics in registry order.
export async function loadRegistryEntries<Entry, Value>(
  entries: readonly Entry[],
  diagnostics: Diagnostic[],
  read: (entry: Entry, issues: Diagnostic[], index: number) => Promise<[string, Value] | undefined>,
): Promise<Map<string, Value>> {
  const result = new Map<string, Value>();
  for (let start = 0; start < entries.length; start += BATCH_SIZE) {
    const batch = await Promise.allSettled(entries.slice(start, start + BATCH_SIZE).map(async (entry, offset) => {
      const issues: Diagnostic[] = [];
      const item = await read(entry, issues, start + offset);
      return { item, issues };
    }));
    for (const outcome of batch) {
      if (outcome.status === "rejected") throw outcome.reason;
      const { item, issues } = outcome.value;
      diagnostics.push(...issues);
      if (item) result.set(...item);
    }
  }
  return result;
}
