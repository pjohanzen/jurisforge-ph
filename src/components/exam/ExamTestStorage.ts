import { vi } from "vitest";

/** Node 26 shadows jsdom's Web Storage with an unset global, so tests bring their own. */
export function stubWebStorage(): void {
  for (const name of ["localStorage", "sessionStorage"]) {
    const items = new Map<string, string>();
    vi.stubGlobal(name, {
      get length() {
        return items.size;
      },
      key: (index: number) => [...items.keys()][index] ?? null,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, String(value)),
      removeItem: (key: string) => void items.delete(key),
      clear: () => items.clear(),
    });
  }
}
