import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT_DIR = fileURLToPath(new URL("../..", import.meta.url));
const SERVER_DIR = join(ROOT_DIR, "server");
const MODULES_DIR = join(SERVER_DIR, "modules");
const SCANNED_DIRS = ["server", "api", "src", "tests"].map((name) => join(ROOT_DIR, name));

const SPECIFIER_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?(?:[^"'`;]*?\sfrom\s+)?["']([^"']+)["']/g,
  /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  /\bvi\.(?:mock|doMock|importActual)\s*\(\s*["']([^"']+)["']/g,
];

function collectSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) return collectSourceFiles(fullPath);
    return /\.tsx?$/.test(entry) ? [fullPath] : [];
  });
}

function importsOf(file: string) {
  const content = readFileSync(file, "utf8");
  return SPECIFIER_PATTERNS.flatMap((pattern) =>
    [...content.matchAll(pattern)].map((match) => ({
      specifier: match[1] ?? "",
      where: `${relative(ROOT_DIR, file)}:${content.slice(0, match.index).split("\n").length}`,
    })),
  );
}

function resolveTarget(file: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return join(ROOT_DIR, specifier.slice(2));
  if (specifier.startsWith(".")) return resolve(dirname(file), specifier);
  return null;
}

function moduleOf(path: string): string | null {
  const [first, name] = relative(SERVER_DIR, path).split(sep);
  return first === "modules" && name ? name : null;
}

function isTestFile(file: string): boolean {
  return /(\.(test|spec)|\.e2e\.helpers)\.tsx?$/.test(file) || file.startsWith(join(ROOT_DIR, "tests") + sep);
}

export function findBoundaryViolations(files: string[]): string[] {
  return files.flatMap((file) =>
    importsOf(file).flatMap(({ specifier, where }) => {
      const target = resolveTarget(file, specifier)?.replace(/\.(js|ts)$/, "");
      if (!target) return [];
      const targetModule = moduleOf(target);
      if (!targetModule) return [];
      const moduleDir = join(MODULES_DIR, targetModule);
      const isTestingEntry = target === join(moduleDir, "testing");
      const mayUseTesting = isTestFile(file) || file === `${join(MODULES_DIR, moduleOf(file) ?? "", "testing")}.ts`;
      if (isTestingEntry && !mayUseTesting) return [`${where} 非測試檔不能引用 ${specifier}(testing.ts 只給測試檔用)`];
      if (isTestingEntry || targetModule === moduleOf(file)) return [];
      if (target === moduleDir || target === join(moduleDir, "index")) return [];
      return [`${where} 引用 ${specifier}(只能引用 ${targetModule} 的 index.ts)`];
    }),
  );
}

export function findTestDataAccessViolations(files: string[]): string[] {
  return files.filter(isTestFile).flatMap((file) =>
    importsOf(file)
      .filter(({ specifier }) => specifier === "drizzle-orm" || specifier === "pg" || /(^|\/)(shared\/db|schema)(\.js)?$/.test(specifier))
      .map(({ specifier, where }) => `${where} 測試不能引用 ${specifier}(資料操作改呼叫模組匯出的函式)`),
  );
}

describe("模組邊界(ADR parker-api-0004)", () => {
  const files = SCANNED_DIRS.flatMap(collectSourceFiles);

  it("模組外只引用模組的 index.ts,testing.ts 只給測試檔用", () => {
    expect(findBoundaryViolations(files)).toEqual([]);
  });

  it("測試檔不直接用資料庫與資料表", () => {
    expect(findTestDataAccessViolations(files)).toEqual([]);
  });
});
