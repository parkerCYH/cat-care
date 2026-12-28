import { describe, expect, it } from 'vitest';
import { messages } from './messages';

const ARGUMENTS = [new Date(2026, 0, 15), 'x', 'y'];

function collect(node: unknown, path: string): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (typeof node === 'function') {
    const argument = path.endsWith('monthTitle') ? ARGUMENTS[0] : ARGUMENTS[1];
    return collect(node(argument, ARGUMENTS[2]), path);
  }
  return Object.entries(node as object).flatMap(([key, value]) =>
    collect(value, path ? `${path}.${key}` : key),
  );
}

describe('中英文字典 (#279)', () => {
  const chinese = collect(messages.zh, '');
  const english = collect(messages.en, '');

  it('兩種語言的項目一一對應', () => {
    expect(english.map(([path]) => path).sort()).toEqual(chinese.map(([path]) => path).sort());
  });

  it('英文版驗血編輯頁標題用 bloodwork (#331)', () => {
    expect(messages.en.blood.editTitle).toBe('Edit bloodwork record');
  });

  it('每一筆都有文字', () => {
    expect([...chinese, ...english].filter(([, text]) => text.trim() === '')).toEqual([]);
  });

  it('英文字典沒有中文', () => {
    expect(english.filter(([, text]) => /[\u4e00-\u9fff]/.test(text))).toEqual([]);
  });
});
