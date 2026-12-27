import type { PersistedAppState, StorageEnvelope } from '../types/store';

export const STORAGE_KEY = 'feige-eval-vob-console:state:v5_b2b';
export const SCHEMA_VERSION = 4;

const LEGACY_KEYS = [
  'feige-eval-vob-console:state:v4_1',
  'feige-eval-vob-console:state:v4',
  'feige-eval-vob-console:state:v3',
  'feige-eval-vob-console:state:v2',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasUniqueIds(items: unknown[]): boolean {
  const ids = new Set<string>();
  for (const item of items) {
    if (!isRecord(item) || typeof item.id !== 'string' || item.id.length === 0) {
      return false;
    }
    if (ids.has(item.id)) return false;
    ids.add(item.id);
  }
  return true;
}

export function isValidPersistedState(value: unknown): value is PersistedAppState {
  if (!isRecord(value)) return false;
  if (value.schemaVersion !== SCHEMA_VERSION) return false;
  if (
    !Array.isArray(value.evalCases) ||
    !Array.isArray(value.vobSamples) ||
    !Array.isArray(value.actionItems) ||
    !Array.isArray(value.tagRules)
  ) {
    return false;
  }
  if (!hasUniqueIds(value.evalCases) || !hasUniqueIds(value.vobSamples)) return false;
  if (!hasUniqueIds(value.actionItems) || !hasUniqueIds(value.tagRules)) return false;

  for (const item of value.evalCases) {
    if (!isRecord(item)) return false;
    if (!Array.isArray(item.rubric) || item.rubric.length !== 4) return false;
    if (typeof item.title !== 'string' || typeof item.scenario !== 'string') return false;
    if (!Array.isArray(item.dialogue) || !Array.isArray(item.trajectory)) return false;
  }

  for (const item of value.vobSamples) {
    if (!isRecord(item)) return false;
    if (typeof item.quote !== 'string' || typeof item.l1Tag !== 'string') return false;
    if (typeof item.channel !== 'string' || typeof item.severity !== 'string') return false;
  }

  return true;
}

export function loadPersistedState(): PersistedAppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const envelope: unknown = JSON.parse(raw);
    if (!isRecord(envelope) || envelope.schemaVersion !== SCHEMA_VERSION) return null;
    return isValidPersistedState(envelope.data) ? envelope.data : null;
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedAppState): boolean {
  try {
    const envelope: StorageEnvelope = {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      data: state,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    for (const key of LEGACY_KEYS) window.localStorage.removeItem(key);
  } catch {
    // 存储不可用时内存状态仍可继续使用。
  }
}