import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import app from "../../app.js";

type Node = Record<string, unknown>;
type Operation = { responses: Node };

const expected = JSON.parse(
  readFileSync(new URL("./parker-api-contract.json", import.meta.url), "utf8"),
) as Record<string, Operation>;

function normalize(node: unknown, spec: Node): unknown {
  if (Array.isArray(node)) return node.map((item) => normalize(item, spec));
  if (!node || typeof node !== "object") return node;
  const object = node as Node;
  if (typeof object.$ref === "string") {
    const target = object.$ref.slice(2).split("/").reduce<unknown>((parent, key) => (parent as Node)[key], spec);
    return normalize(target, spec);
  }
  const ignored = (key: string) =>
    key === "tags" || key === "security" || ((key === "description" || key === "summary") && typeof object[key] !== "object");
  return Object.fromEntries(
    Object.keys(object)
      .filter((key) => !ignored(key))
      .map((key) => [key, normalize(object[key], spec)]),
  );
}

const isAddedTimelineItem = (node: unknown) =>
  (node as { properties?: { type?: { enum?: string[] } } } | null)?.properties?.type?.enum?.includes("feeding") ?? false;

function withoutAddedTimelineItems(node: unknown): unknown {
  if (Array.isArray(node)) return node.filter((item) => !isAddedTimelineItem(item)).map(withoutAddedTimelineItems);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => key !== "feeding")
      .map(([key, value]) => [key, withoutAddedTimelineItems(value)]),
  );
}

describe("cat-care record API contract against parker-api bdc949c", () => {
  it("covers the 21 record and timeline operations", () => {
    expect(Object.keys(expected)).toHaveLength(21);
  });

  it.each(Object.keys(expected))("%s has the same parameters, request body and responses", async (key) => {
    const spec = (await (await app.request("/openapi.json")).json()) as Node & { paths: Record<string, Node> };
    const [method, path] = key.split(" ") as [string, string];
    const { responses, ...rest } = expected[key]!;
    const keepsForbidden = method === "PATCH" || method === "DELETE";
    const wanted = Object.entries(responses).filter(([status]) => status !== "403" || keepsForbidden);

    expect(withoutAddedTimelineItems(normalize(spec.paths[path]?.[method.toLowerCase()], spec))).toEqual({
      ...rest,
      responses: Object.fromEntries(wanted),
    });
  });
});
