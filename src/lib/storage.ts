import { storage } from 'wxt/utils/storage';

export type Stored<T> = {
  getValue: () => Promise<T>;
  setValue: (value: T) => Promise<void>;
  watch: (callback: (value: T) => void) => () => void;
};

type ExtensionGlobal = { runtime?: { id?: string } };

/** Extension storage, or localStorage for the panel embedded in WindPanel's own website. */
export function stored<T>(name: string, fallback: T): Stored<T> {
  const key = `local:windpanel-${name}` as const;
  // Chrome only recently added the `browser` global, so check both names.
  const { browser, chrome } = globalThis as { browser?: ExtensionGlobal; chrome?: ExtensionGlobal };
  if (browser?.runtime?.id || chrome?.runtime?.id) return storage.defineItem<T>(key, { fallback });

  return {
    async getValue() {
      try {
        return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
      } catch {
        return fallback;
      }
    },
    async setValue(value) {
      localStorage.setItem(key, JSON.stringify(value));
    },
    watch: () => () => {},
  };
}
