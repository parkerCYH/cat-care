// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { recentStatus } from './recentStatus';
import { fromDayNumber, toDayNumber } from './date';

const TODAY = '2026-07-01';
const at = (daysAgo: number, time = '12:00:00') => `${fromDayNumber(toDayNumber(TODAY) - daysAgo)}T${time}+08:00`;
const status = ({
  bowels = [] as number[],
  weights = [] as [number, number][],
  vomits = [] as number[],
}) =>
  recentStatus(
    {
      bowels: bowels.map((day) => ({ recordedAt: at(day) })),
      weights: weights.map(([day, weightGrams]) => ({ measuredAt: at(day), weightGrams })),
      vomits: vomits.map((day) => ({ recordedAt: at(day) })),
    },
    TODAY,
  );

describe('recentStatus', () => {
  it('沒有紀錄時三種都是 null', () => {
    expect(status({})).toEqual({ bowel: null, weight: null, vomit: null });
  });

  it('幾天前照台灣日期算,午夜前後分開', () => {
    const daysAgo = (recordedAt: string) =>
      recentStatus({ bowels: [{ recordedAt }], weights: [], vomits: [] }, TODAY).bowel?.daysAgo;
    expect(daysAgo('2026-06-30T16:00:00.000Z')).toBe(0);
    expect(daysAgo('2026-06-30T15:59:59.000Z')).toBe(1);
    expect(daysAgo(at(2, '23:59:59'))).toBe(2);
  });

  it('最近 30 天平均包含第 29 天,不含第 30 天', () => {
    expect(status({ bowels: [0, 29, 30] }).bowel?.recentGap).toBe(29);
  });

  it('半年前只算 181 到 210 天前', () => {
    expect(status({ bowels: [180, 181, 210, 211] }).bowel?.pastGap).toBe(29);
  });

  it('期間內不到 2 筆排便不算平均', () => {
    expect(status({ bowels: [3, 200] }).bowel).toEqual({ daysAgo: 3, recentGap: null, pastGap: null });
  });

  it('體重取最新一筆,公斤到小數兩位', () => {
    expect(status({ weights: [[5, 4000], [2, 4204]] }).weight).toEqual({ kg: 4.2, daysAgo: 2, past: null });
  });

  it('3 個月前取 75 到 105 天裡最接近 90 天的那一筆,附實際日期', () => {
    expect(status({ weights: [[75, 4100], [88, 4300], [105, 4500]] }).weight?.past).toEqual({
      kg: 4.3,
      date: '2026-04-04',
    });
    expect(status({ weights: [[75, 4100]] }).weight?.past?.kg).toBe(4.1);
    expect(status({ weights: [[105, 4500]] }).weight?.past?.kg).toBe(4.5);
    expect(status({ weights: [[74, 4100], [106, 4500]] }).weight?.past).toBeNull();
  });

  it('嘔吐算最近 30 天次數,以前記過但最近沒有是 0', () => {
    expect(status({ vomits: [0, 29, 30] }).vomit).toEqual({ recentCount: 2 });
    expect(status({ vomits: [30] }).vomit).toEqual({ recentCount: 0 });
  });
});
