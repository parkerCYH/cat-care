import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuestData } from './data';

const source = vi.hoisted(() => ({ marker: 'qa' }));

vi.mock('@/i18n/language', () => ({ getLanguage: () => 'zh' }));
vi.mock('./data', async (importOriginal) => {
  const original = await importOriginal<typeof import('./data')>();
  return {
    ...original,
    createSeedData: (): GuestData => {
      const seed = original.createSeedData();
      return {
        ...seed,
        cats: seed.cats.map((cat) => ({ ...cat, name: `${source.marker}-cat-name` })),
        records: seed.records.map((record) => ({ ...record, id: `${source.marker}-${record.id}` })),
      };
    },
  };
});

const CATS = 'http://localhost/api/v1/cat-care/cats';
const TIMELINE = `${CATS}/demo-cat/timeline?from=2000-01-01&to=2999-12-31`;

describe('mockup 模式的貓咪與紀錄', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('貓咪清單跟著訪客版示範資料走', async () => {
    const { readDemo } = await import('../../mockup/fixtures');

    const cats = (await readDemo(CATS)) as { id: string; name: string }[];

    expect(cats.map(({ id, name }) => ({ id, name }))).toEqual([{ id: 'demo-cat', name: 'qa-cat-name' }]);
  });

  it('時間軸跟著訪客版示範資料走,每一筆都在', async () => {
    const { readDemo } = await import('../../mockup/fixtures');
    const { createSeedData } = await import('./data');

    const timeline = (await readDemo(TIMELINE)) as { items: { id: string }[] };

    const expected = createSeedData().records.map((record) => record.id);
    expect(expected.every((id) => id.startsWith('qa-'))).toBe(true);
    expect(timeline.items.map((item) => item.id).sort()).toEqual(expected.sort());
  });

  it('空白情境沒有紀錄,貓咪照樣在,也不影響正常情境', async () => {
    const { readDemo } = await import('../../mockup/fixtures');

    expect(await readDemo(TIMELINE, { empty: true })).toEqual({ items: [], previousDate: null });
    expect(await readDemo(CATS, { empty: true })).toHaveLength(1);
    expect(((await readDemo(TIMELINE)) as { items: unknown[] }).items.length).toBeGreaterThan(0);
  });
});
