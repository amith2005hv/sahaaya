import type { MemoryKey } from "@/types/form";
import { containsSensitivePII } from "@/lib/privacy";

/**
 * Saved memory: name, village and family name — nothing else, ever.
 * Stored only in this browser's localStorage, only after the person says yes.
 * It is never sent to a server or to AI.
 */
export const MEMORY_KEYS: MemoryKey[] = ["name", "village", "family"];

const STORAGE_KEY = "sahaaya.memory.v1";
const MAX_LENGTH = 100;

export type MemoryConsent = "unknown" | "granted" | "declined";

export interface MemoryState {
  consent: MemoryConsent;
  values: Partial<Record<MemoryKey, string>>;
}

export const EMPTY_MEMORY: MemoryState = { consent: "unknown", values: {} };

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Returns a cleaned value that is safe to remember, or null if it must not be saved. */
export function sanitizeMemoryValue(key: string, value: string): string | null {
  if (!(MEMORY_KEYS as string[]).includes(key)) return null;
  const v = value.replace(/\s+/g, " ").trim();
  if (v.length < 2 || v.length > MAX_LENGTH) return null;
  if (containsSensitivePII(v)) return null;
  // A name, village or family name never needs a long digit run.
  if (/\d{4,}/.test(v)) return null;
  return v;
}

/** Keep only allowed keys with safe values, no matter what is in storage. */
export function normalizeMemory(raw: unknown): MemoryState {
  const out: MemoryState = { consent: "unknown", values: {} };
  if (!raw || typeof raw !== "object") return out;
  const obj = raw as { consent?: unknown; values?: unknown };
  if (obj.consent === "granted" || obj.consent === "declined") {
    out.consent = obj.consent;
  }
  if (out.consent === "granted" && obj.values && typeof obj.values === "object") {
    for (const key of MEMORY_KEYS) {
      const candidate = (obj.values as Record<string, unknown>)[key];
      if (typeof candidate === "string") {
        const clean = sanitizeMemoryValue(key, candidate);
        if (clean) out.values[key] = clean;
      }
    }
  }
  return out;
}

export function loadMemory(): MemoryState {
  const storage = getStorage();
  if (!storage) return { ...EMPTY_MEMORY, values: {} };
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text ? normalizeMemory(JSON.parse(text)) : { ...EMPTY_MEMORY, values: {} };
  } catch {
    return { ...EMPTY_MEMORY, values: {} };
  }
}

export function saveMemory(state: MemoryState): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const safe = normalizeMemory(state);
    // Declined with nothing saved: remember only the "no" so we do not nag.
    storage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Storage full or blocked: memory simply stays off.
  }
}

export function clearMemory(): void {
  const storage = getStorage();
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Pure helpers used by the app state. */
export function withConsent(state: MemoryState, consent: MemoryConsent): MemoryState {
  return consent === "granted"
    ? { consent, values: state.values }
    : { consent, values: {} };
}

export function withValue(state: MemoryState, key: MemoryKey, value: string): MemoryState {
  if (state.consent !== "granted") return state;
  const clean = sanitizeMemoryValue(key, value);
  if (!clean) return state;
  return { ...state, values: { ...state.values, [key]: clean } };
}

export function withoutValue(state: MemoryState, key: MemoryKey): MemoryState {
  const values = { ...state.values };
  delete values[key];
  return { ...state, values };
}
