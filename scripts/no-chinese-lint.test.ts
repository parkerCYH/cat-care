import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const RULE = 'local/no-chinese-outside-dictionary';
const eslint = new ESLint();

async function hits(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath });
  expect(result.fatalErrorCount).toBe(0);
  return result.messages.filter((message) => message.ruleId === RULE).length;
}

describe('字典以外的中文會讓 lint 失敗 (#279)', () => {
  it.each([
    ['字串', "export const a = '貓咪';"],
    ['樣板字串', 'export const a = (n: number) => `共 ${n} 筆`;'],
    ['JSX 文字', 'export const A = () => <p>貓咪</p>;'],
    ['JSX 屬性', 'export const A = () => <input placeholder="貓咪" />;'],
    ['全形標點', "export const a = '、';"],
  ])('頁面裡的%s', async (_name, code) => {
    expect(await hits('src/pages/Probe.tsx', code)).toBeGreaterThan(0);
  });

  it('註解不算', async () => {
    expect(await hits('src/pages/Probe.tsx', '// 貓咪\nexport const a = 1;')).toBe(0);
  });

  it.each([
    'src/i18n/messages/probe.ts',
    'src/pages/Probe.test.ts',
    'src/api/generated/probe.ts',
    'src/api/generated-zod/probe.ts',
  ])('%s 不檢查', async (filePath) => {
    const [result] = await eslint.lintText("export const a = '貓咪';", { filePath });
    expect(result?.messages.filter((message) => message.ruleId === RULE) ?? []).toEqual([]);
  });

  it('系統設定只放行語言選項的「中文」', async () => {
    const file = 'src/components/SettingsDialog.tsx';
    expect(await hits(file, "export const a = '中文';")).toBe(0);
    expect(await hits(file, "export const a = '中文字';")).toBe(1);
  });
});
