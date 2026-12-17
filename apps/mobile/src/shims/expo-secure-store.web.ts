type Options = {
  keychainAccessible?: number;
  requireAuthentication?: boolean;
};

const memory = new Map<string, string>();

function storage(): Storage | null {
  try {
    return typeof globalThis.localStorage === "undefined" ? null : globalThis.localStorage;
  } catch {
    return null;
  }
}

export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 6;
export const AFTER_FIRST_UNLOCK = 5;
export const WHEN_UNLOCKED = 1;
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 3;

export async function isAvailableAsync(): Promise<boolean> {
  return true;
}

export function getItem(key: string, _options?: Options): string | null {
  const store = storage();
  if (!store) return memory.get(key) ?? null;
  try {
    return store.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export async function getItemAsync(key: string, _options?: Options): Promise<string | null> {
  return getItem(key, _options);
}

export function setItem(key: string, value: string, _options?: Options): void {
  const store = storage();
  if (!store) {
    memory.set(key, value);
    return;
  }
  try {
    store.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}

export async function setItemAsync(key: string, value: string, _options?: Options): Promise<void> {
  setItem(key, value, _options);
}

export function deleteItem(key: string, _options?: Options): void {
  const store = storage();
  if (!store) {
    memory.delete(key);
    return;
  }
  try {
    store.removeItem(key);
  } catch {
    memory.delete(key);
  }
}

export async function deleteItemAsync(key: string, _options?: Options): Promise<void> {
  deleteItem(key, _options);
}
