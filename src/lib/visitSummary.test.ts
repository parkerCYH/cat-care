// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { linePositions, recentBloodworks, summarize, summaryPeriod } from './visitSummary';

const today = '2026-06-30';
const at = (date: string) => `${date}T04:00:00.000Z`;
const bowel = (date: string, isAbnormal = false) => ({ type: 'bowel', occurredAt: at(date), isAbnormal });
const run = (items: unknown[]) => summarize(items as Parameters<typeof summarize>[0], today);

describe('summaryPeriod', () => {
  it('沒有開始日期時取最近 90 天', () => {
    expect(summaryPeriod(null, today)).toEqual({ from: '2026-04-02', to: today, clipped: false });
  });
  it('剛好 366 天不裁,367 天裁成 366 天', () => {
    expect(summaryPeriod('2025-06-30', today)).toMatchObject({ from: '2025-06-30', clipped: false });
    expect(summaryPeriod('2025-06-29', today)).toMatchObject({ from: '2025-06-30', clipped: true });
  });
  it('開始日期在今天之後時取今天', () => {
    expect(summaryPeriod('2026-07-05', today)).toMatchObject({ from: today, clipped: false });
  });
});

describe('summarize', () => {
  it('餵食:乾糧算次數和公克數,其他種類加總份數', () => {
    const feeding = (food: string, grams: number | null, portions: number | null) =>
      ({ type: 'feeding', occurredAt: at('2026-06-01'), food, grams, portions });
    expect(run([
      feeding('dry', 10, null), feeding('dry', 15, null),
      feeding('can', null, 1), feeding('can', null, 0.5), feeding('treat', null, 2),
    ]).feeding).toEqual({
      dry: { count: 2, grams: 25 },
      portions: [{ food: 'can', total: 1.5 }, { food: 'treat', total: 2 }],
    });
  });
  it('餵食:小數公克加總不帶浮點誤差', () => {
    const dry = (grams: number) =>
      ({ type: 'feeding', occurredAt: at('2026-06-01'), food: 'dry', grams, portions: null });
    expect(run([dry(10.1), dry(10.2)]).feeding.dry.grams).toBe(20.3);
    expect(run([dry(3.3), dry(3.3), dry(3.3)]).feeding.dry.grams).toBe(9.9);
  });
  it('沒有紀錄', () => {
    expect(run([])).toEqual({
      weights: [],
      feeding: { dry: { count: 0, grams: 0 }, portions: [] },
      bowel: { count: 0, abnormal: 0, averageGap: null, longestGap: null },
      vomit: { count: 0, kinds: [] },
      fluid: { count: 0, totalMl: 0 },
    });
  });
  it('體重由舊到新,點滴加總,嘔吐依種類計數', () => {
    const stats = run([
      { type: 'weight', occurredAt: at('2026-06-20'), weightGrams: 4100 },
      { type: 'weight', occurredAt: at('2026-06-01'), weightGrams: 4300 },
      { type: 'fluid', occurredAt: at('2026-06-01'), volumeMl: 100 },
      { type: 'fluid', occurredAt: at(today), volumeMl: 50 },
      { type: 'vomit', occurredAt: at(today), vomitType: 'other', vomitTypeOther: '草' },
      { type: 'vomit', occurredAt: at(today), vomitType: 'other', vomitTypeOther: '草' },
    ]);
    expect(stats.weights.map((weight) => weight.kg)).toEqual([4.3, 4.1]);
    expect(stats.fluid).toEqual({ count: 2, totalMl: 150 });
    expect(stats.vomit.count).toBe(2);
    expect(stats.vomit.kinds.map(([, count]) => count)).toEqual([2]);
  });
  it('最久間隔算到今天,平均只算紀錄之間', () => {
    expect(run([bowel('2026-06-20'), bowel('2026-06-22', true), bowel('2026-06-24')]).bowel).toEqual({
      count: 3,
      abnormal: 1,
      averageGap: 2,
      longestGap: 6,
    });
  });
  it('只有一次排便時用到今天的天數', () => {
    expect(run([bowel('2026-06-25')]).bowel).toMatchObject({ averageGap: null, longestGap: 5 });
  });
  it('今天剛排便且只有一次時不算最久間隔', () => {
    expect(run([bowel(today)]).bowel.longestGap).toBeNull();
  });
  it('每一項只有一筆', () => {
    const stats = run([
      { type: 'weight', occurredAt: at(today), weightGrams: 4100 },
      { type: 'vomit', occurredAt: at(today), vomitType: 'other', vomitTypeOther: '草' },
      { type: 'fluid', occurredAt: at(today), volumeMl: 80 },
      bowel(today, true),
    ]);
    expect(stats.weights.map((weight) => weight.kg)).toEqual([4.1]);
    expect(stats.bowel).toEqual({ count: 1, abnormal: 1, averageGap: null, longestGap: null });
    expect(stats.vomit.count).toBe(1);
    expect(stats.vomit.kinds.map(([, count]) => count)).toEqual([1]);
    expect(stats.fluid).toEqual({ count: 1, totalMl: 80 });
  });
  it('期間第一天與最後一天的紀錄都算進每一項', () => {
    const { from, to } = summaryPeriod(null, today);
    const stats = run(
      [from, to].flatMap((date) => [
        { type: 'weight', occurredAt: at(date), weightGrams: 4100 },
        { type: 'vomit', occurredAt: at(date), vomitType: 'other', vomitTypeOther: '草' },
        { type: 'fluid', occurredAt: at(date), volumeMl: 80 },
        bowel(date, true),
      ]),
    );
    expect(stats.weights).toHaveLength(2);
    expect(stats.bowel).toEqual({ count: 2, abnormal: 2, averageGap: 89, longestGap: 89 });
    expect(stats.vomit.count).toBe(2);
    expect(stats.fluid).toEqual({ count: 2, totalMl: 160 });
  });
  it('日期照台灣時間算', () => {
    const late = { type: 'bowel', occurredAt: '2026-06-28T17:00:00.000Z', isAbnormal: false };
    expect(run([late]).bowel.longestGap).toBe(1);
  });
});

describe('recentBloodworks', () => {
  const record = (date: string, status = 'confirmed') => ({ id: `${date}-${status}`, recordedAt: at(date), status });
  const pick = (records: unknown[]) =>
    recentBloodworks(records as Parameters<typeof recentBloodworks>[0], '2026-06-01', today).map((item) => item.id);

  it('含期間第一天與最後一天,不含期間外與草稿', () => {
    expect(
      pick([record('2026-05-31'), record('2026-06-01'), record(today), record('2026-06-15', 'draft')]),
    ).toEqual(['2026-06-01-confirmed', '2026-06-30-confirmed']);
  });
  it('超過兩次只取最近兩次,只有一次就一筆', () => {
    expect(pick([record('2026-06-03'), record('2026-06-02'), record('2026-06-04')])).toEqual([
      '2026-06-03-confirmed',
      '2026-06-04-confirmed',
    ]);
    expect(pick([record('2026-06-02')])).toHaveLength(1);
  });
});

describe('linePositions', () => {
  it('橫向位置照日期比例', () => {
    expect(linePositions([10, 11, 20])).toEqual([0, 0.1, 1]);
  });
});
