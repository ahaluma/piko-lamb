/**
 * Tiny localStorage wrapper. Everything stays on the device, so the game works offline.
 * In memory mode (a parent trying the game) nothing is written to the device.
 */
const PREFIX = 'piko.';
let memory = null;

export function useMemoryStorage(on) {
  memory = on ? new Map() : null;
}

export function load(key, fallback = null) {
  try {
    const raw = memory ? memory.get(key) : localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    if (memory) memory.set(key, JSON.stringify(value));
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the game still works, it just forgets.
  }
}

export function remove(key) {
  try {
    if (memory) memory.delete(key);
    else localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

/** Always the device, also in memory mode (profiles themselves). */
export const device = {
  load(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  save(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      // ignore
    }
  },
};
