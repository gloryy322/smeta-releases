export function validateBlockOrder(raw, defaults) {
  if (!Array.isArray(defaults) || !defaults.length) return [];
  if (!Array.isArray(raw)) return [...defaults];
  const expected = new Set(defaults);
  const seen = new Set();
  const valid = [];
  for (const item of raw) {
    if (typeof item === 'string' && expected.has(item) && !seen.has(item)) {
      seen.add(item);
      valid.push(item);
    }
  }
  for (const item of defaults) {
    if (!seen.has(item)) valid.push(item);
  }
  return valid;
}

export function loadStoredBlockOrder(storageKey, defaults, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(storageKey);
    if (!raw) return [...defaults];
    return validateBlockOrder(JSON.parse(raw), defaults);
  } catch {
    return [...defaults];
  }
}

export function saveStoredBlockOrder(storageKey, order, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(storageKey, JSON.stringify(order));
  } catch {}
}
