import { describe, expect, it, vi } from 'vitest';
import { createSeedData } from './data';
import { SAMPLE_BLOODWORK_VALUES, SAMPLE_RECORD_ID_PREFIX } from './sampleBloodwork';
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
  it('seeds all seven record types', () => {
    const { records } = createGuestStore(memoryStorage()).getState();
    expect(new Set(records.map((record) => record.type))).toEqual(
      new Set(['bowel', 'weight', 'vomit', 'fluid', 'visit', 'bloodwork', 'feeding']),
    );
  });

  it('keeps changes after reload', () => {
    const storage = memoryStorage();
    createGuestStore(storage).getState().removeRecord('demo-bowel-1');
    const ids = createGuestStore(storage).getState().records.map((record) => record.id);
    expect(ids).toEqual(seedIds.filter((id) => id !== 'demo-bowel-1'));
  });

  it('reads visits stored without a bloodwork link', () => {
    const storage = memoryStorage();
    createGuestStore(storage).getState().removeRecord('demo-bowel-1');
    const stored = storage().getItem(GUEST_STORAGE_KEY) ?? '';
    storage().setItem(GUEST_STORAGE_KEY, stored.replaceAll(',"bloodworkRecordId":null', ''));
    expect(storage().getItem(GUEST_STORAGE_KEY)).not.toContain('bloodworkRecordId');
    const { records } = createGuestStore(storage).getState();
    expect(records.find((record) => record.type === 'visit')).toMatchObject({ bloodworkRecordId: null });
  });

  it('only unlinks visits when a linked report is removed', () => {
    const store = createGuestStore(memoryStorage());
    const visit = store.getState().records.find((record) => record.type === 'visit')!;
    store.getState().saveRecord({ ...visit, bloodworkRecordId: 'demo-bloodwork-1' });
    const before = store.getState().records;
    store.getState().removeRecord('demo-bowel-1');
    expect(store.getState().records).toEqual(before.filter((record) => record.id !== 'demo-bowel-1'));
    store.getState().removeRecord('demo-bloodwork-1');
    expect(store.getState().records.find((record) => record.id === visit.id)).toEqual({
      ...visit,
      bloodworkRecordId: null,
    });
  });

  it('keeps an unconfirmed sample draft after reload', () => {
    const storage = memoryStorage();
    const draft = {
      id: `${SAMPLE_RECORD_ID_PREFIX}draft`,
      catId: 'demo-cat',
      at: new Date(0).toISOString(),
      type: 'bloodwork' as const,
      status: 'draft' as const,
      values: SAMPLE_BLOODWORK_VALUES,
    };
    createGuestStore(storage).getState().saveRecord(draft);
    const { records } = createGuestStore(storage).getState();
    expect(records.map((record) => record.id)).toEqual([...seedIds, draft.id]);
    expect(records.at(-1)).toEqual(draft);
  });

  it('restores a deleted demo cat and its records', () => {
    const store = createGuestStore(memoryStorage());
    store.getState().removeCat('demo-cat');
    expect(store.getState().records).toEqual([]);
    store.getState().restoreDemoData();
    expect(store.getState().cats.map((cat) => cat.id)).toEqual(['demo-cat']);
    expect(store.getState().records).toHaveLength(seedIds.length);
  });

  it('restores the original content after edits and additions', () => {
    vi.useFakeTimers();
    const store = createGuestStore(memoryStorage());
    const original = createSeedData();
    const [cat] = original.cats;
    const [record] = original.records;
    store.getState().saveCat({ ...cat, name: 'renamed' });
    store.getState().saveCat({ ...cat, id: 'added-cat' });
    store.getState().saveRecord({ ...record, at: new Date(0).toISOString() });
    store.getState().saveRecord({ ...record, id: 'added-record' });
    store.getState().restoreDemoData();
    expect(store.getState().cats).toEqual(original.cats);
    expect(store.getState().records).toEqual(original.records);
    vi.useRealTimers();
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
