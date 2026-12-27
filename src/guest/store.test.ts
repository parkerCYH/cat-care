import { describe, expect, it } from 'vitest';
import { createSeedData } from './data';
import { createGuestStore, GUEST_STORAGE_KEY } from './store';

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(GUEST_STORAGE_KEY, initial);
  return () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  });
}

const seedIds = createSeedData().records.map((record) => record.id);

describe('guest store', () => {
  it('seeds all five record types', () => {
    const { records } = createGuestStore(memoryStorage()).getState();
    expect(new Set(records.map((record) => record.type))).toEqual(
      new Set(['bowel', 'weight', 'vomit', 'fluid', 'bloodwork']),
    );
  });

  it('keeps changes after reload', () => {
    const storage = memoryStorage();
    createGuestStore(storage).getState().removeRecord('demo-bowel-1');
    const ids = createGuestStore(storage).getState().records.map((record) => record.id);
    expect(ids).toEqual(seedIds.filter((id) => id !== 'demo-bowel-1'));
  });

  it('restores a deleted demo cat and its records', () => {
    const store = createGuestStore(memoryStorage());
    store.getState().removeCat('demo-cat');
    expect(store.getState().records).toEqual([]);
    store.getState().restoreDemoData();
    expect(store.getState().cats.map((cat) => cat.id)).toEqual(['demo-cat']);
    expect(store.getState().records).toHaveLength(seedIds.length);
  });

  it.each([
    ['broken JSON', '{oops'],
    ['old version', JSON.stringify({ state: { pets: [] }, version: 0 })],
    ['wrong shape', JSON.stringify({ state: { cats: 'x', records: [] }, version: 1 })],
  ])('falls back to demo data for %s', (_label, raw) => {
    const { records } = createGuestStore(memoryStorage(raw)).getState();
    expect(records.map((record) => record.id)).toEqual(seedIds);
  });
});
