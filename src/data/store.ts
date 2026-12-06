const STORAGE_PREFIX = 'marrc:';

function readCollection<T>(key: string, seed: T[]): T[] {
  const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
  if (!raw) return seed;
  try {
    return JSON.parse(raw) as T[];
  } catch {
    return seed;
  }
}

function writeCollection<T>(key: string, items: T[]): void {
  window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(items));
}

export interface Collection<T extends { id: string }> {
  getAll: () => T[];
  getById: (id: string) => T | undefined;
  add: (item: Omit<T, 'id'>) => T;
  update: (id: string, patch: Partial<Omit<T, 'id'>>) => T | undefined;
  remove: (id: string) => void;
  reset: () => void;
}

export function createCollection<T extends { id: string }>(
  key: string,
  seed: T[]
): Collection<T> {
  let items = readCollection<T>(key, seed);

  const persist = () => writeCollection(key, items);

  return {
    getAll: () => items,
    getById: (id) => items.find((item) => item.id === id),
    add: (item) => {
      const created = { ...item, id: crypto.randomUUID() } as T;
      items = [...items, created];
      persist();
      return created;
    },
    update: (id, patch) => {
      let updated: T | undefined;
      items = items.map((item) => {
        if (item.id !== id) return item;
        updated = { ...item, ...patch };
        return updated;
      });
      persist();
      return updated;
    },
    remove: (id) => {
      items = items.filter((item) => item.id !== id);
      persist();
    },
    reset: () => {
      items = seed;
      persist();
    },
  };
}
