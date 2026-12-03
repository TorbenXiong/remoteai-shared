import assert from 'node:assert/strict';
import test from 'node:test';
import { getCompanionPetSize, PET_SIZES, setCompanionPetSize,
  getCompanionPetUsageEnabled, setCompanionPetUsageEnabled } from './preferences.ts';

test('restores supported sizes and uses 150% for missing or damaged preferences', t => {
  const values = new Map();
  const sizeKey = 'remoteai:companion-pet-size';
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key) };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
  t.after(() => {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
  });
  assert.equal(getCompanionPetSize(), 150);
  assert.equal(getCompanionPetUsageEnabled(), true);
  assert.equal(setCompanionPetUsageEnabled(false), true);
  assert.equal(getCompanionPetUsageEnabled(), false);
  assert.equal(setCompanionPetUsageEnabled(true), true);
  assert.equal(getCompanionPetUsageEnabled(), true);
  for (const size of PET_SIZES) {
    assert.equal(setCompanionPetSize(size), true);
    assert.equal(getCompanionPetSize(), size);
  }
  assert.equal(setCompanionPetSize(999), false);
  assert.equal(getCompanionPetSize(), 250);
  values.set(sizeKey, '250px');
  assert.equal(getCompanionPetSize(), 150);
});
