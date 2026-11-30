function warn(key: string, error: unknown) {
  console.warn(`[palier] storage failed for ${key}`, error);
}

type StorageListener = (key: string, value: string | null) => void;
let listener: StorageListener | null = null;

export function setStorageListener(next: StorageListener | null) {
  listener = next;
}

export function loadText(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    warn(key, error);
    return null;
  }
}

/** Stores a value that came from the server, so it is not sent back. */
export function writeRemote(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    warn(key, error);
  }
}

export function saveText(key: string, value: string) {
  writeRemote(key, value);
  listener?.(key, value);
}

export function loadJson<T>(key: string, fallback: T): T {
  const raw = loadText(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    warn(key, error);
    return fallback;
  }
}

export function saveJson(key: string, value: unknown) {
  saveText(key, JSON.stringify(value));
}

const draftKey = (skill: string, id: string) => `palier.drafts.${skill.toLowerCase()}.${id}`;

export function loadDraft<T>(skill: string, id: string): T | null {
  return loadJson<T | null>(draftKey(skill, id), null);
}

export function saveDraft(skill: string, id: string, draft: unknown) {
  saveJson(draftKey(skill, id), draft);
}

export function clearDraft(skill: string, id: string) {
  const key = draftKey(skill, id);
  try {
    localStorage.removeItem(key);
  } catch (error) {
    warn(key, error);
  }
  listener?.(key, null);
}

/** Forgets everything tied to an account; the interface language stays with the browser. */
export function clearUserData() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('palier.') && key !== 'palier.lang')
      .forEach((key) => localStorage.removeItem(key));
  } catch (error) {
    warn('palier.*', error);
  }
}
