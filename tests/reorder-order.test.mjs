import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadStoredBlockOrder, saveStoredBlockOrder, validateBlockOrder } from '../src/utils/block-order.js';

const DEFAULTS = ['estimates', 'photos', 'notes', 'passport'];

test('validateBlockOrder preserves valid custom order and recovers from invalid data', () => {
  assert.deepEqual(
    validateBlockOrder(['photos', 'notes', 'estimates', 'passport'], DEFAULTS),
    ['photos', 'notes', 'estimates', 'passport']
  );

  // Deduplicates, strips unknown items, and appends missing defaults in original order
  assert.deepEqual(
    validateBlockOrder(['notes', 'unknown', 'notes', 'photos'], DEFAULTS),
    ['notes', 'photos', 'estimates', 'passport']
  );

  // Handles non-array safely
  assert.deepEqual(validateBlockOrder(null, DEFAULTS), DEFAULTS);
  assert.deepEqual(validateBlockOrder('bad', DEFAULTS), DEFAULTS);
});

test('loadStoredBlockOrder and saveStoredBlockOrder roundtrip via storage safely', () => {
  const map = new Map();
  const mockStorage = {
    getItem: key => map.get(key) ?? null,
    setItem: (key, val) => map.set(key, val),
  };

  assert.deepEqual(loadStoredBlockOrder('k', DEFAULTS, mockStorage), DEFAULTS);

  saveStoredBlockOrder('k', ['passport', 'notes', 'photos', 'estimates'], mockStorage);
  assert.deepEqual(
    loadStoredBlockOrder('k', DEFAULTS, mockStorage),
    ['passport', 'notes', 'photos', 'estimates']
  );

  map.set('k', '{broken json');
  assert.deepEqual(loadStoredBlockOrder('k', DEFAULTS, mockStorage), DEFAULTS);
});
