import { afterEach, describe, expect, it, vi } from 'vitest';

const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('體重詳情的日期時間 (#279)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each(['zh-TW', 'en-US'])('系統語言 %s 時是 YYYY/MM/DD HH:mm', async (language) => {
    vi.stubGlobal('navigator', { language });
    vi.stubGlobal('document', { documentElement: { lang: '' } });
    const { formatDateTime } = await import('./date');

    expect(formatDateTime(new Date(2026, 0, 5, 0, 7).toISOString())).toBe('2026/01/05 00:07');
    expect(formatDateTime(new Date(2026, 11, 27, 21, 58).toISOString())).toBe('2026/12/27 21:58');
  });

  it('src 只有一支 formatDateTime,體重詳情用它', () => {
    const definitions = Object.keys(sources).filter((file) =>
      /\b(function|const|let)\s+formatDateTime\b/.test(sources[file]),
    );

    expect(definitions).toEqual(['./date.ts']);

    const detail = sources['../pages/weight/WeightDetailPage.tsx'];
    expect(detail).toMatch(/import \{ formatDateTime \} from '@\/lib\/date';/);
    expect(detail).toContain('{formatDateTime(record.measuredAt)}');
  });
});

describe('紀錄時間不能晚於現在 (#186)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('現在這一分鐘可以,下一分鐘就擋', async () => {
    vi.stubGlobal('navigator', { language: 'zh-TW' });
    vi.stubGlobal('document', { documentElement: { lang: '' } });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-01T10:30:45'));
    const { dateTimeLocalSchema } = await import('./date');
    const schema = dateTimeLocalSchema('timeRequired');

    expect(schema.safeParse('2026-03-01T10:30').success).toBe(true);
    expect(schema.safeParse('2026-03-01T10:31').error?.issues.map((issue) => issue.message)).toEqual([
      'timeInFuture',
    ]);
  });
});
