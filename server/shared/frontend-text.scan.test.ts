import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT_DIR = fileURLToPath(new URL("../..", import.meta.url));
const SRC_DIR = join(ROOT_DIR, "src");
const OLD_BACKEND = /parker-api|localhost:300[12]\b/i;
const OLD_AI_NAME = /(?<![a-z])eve(?![a-z])/i;

function collectSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) return collectSourceFiles(fullPath);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [fullPath] : [];
  });
}

function textsOf(file: string): { where: string; text: string }[] {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const texts: { where: string; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      texts.push({ where: `${relative(ROOT_DIR, file)}:${line + 1}`, text: node.text });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return texts;
}

describe("畫面程式裡沒有舊後端網址,畫面沒有舊的 AI 名稱 (#216)", () => {
  const texts = [...collectSourceFiles(SRC_DIR), join(ROOT_DIR, "vite.config.ts")].flatMap(textsOf);
  const html = { where: "index.html", text: readFileSync(join(ROOT_DIR, "index.html"), "utf8") };
  const violations = (pattern: RegExp) =>
    [...texts, html].filter(({ text }) => pattern.test(text)).map(({ where, text }) => `${where} ${text.trim()}`);

  it("掃得到畫面上的文字", () => {
    expect(texts.some(({ text }) => text.includes("跟 AI 聊聊"))).toBe(true);
  });

  it("字串裡沒有 parker-api 的網址", () => {
    expect(violations(OLD_BACKEND)).toEqual([]);
  });

  it("字串與 JSX 文字裡沒有 Eve", () => {
    expect(violations(OLD_AI_NAME)).toEqual([]);
  });
});
