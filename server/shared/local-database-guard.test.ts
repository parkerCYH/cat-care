import { describe, expect, it } from "vitest";
import { assertLocalCatCareDatabase, DatabaseGuardError } from "./local-database-guard.js";

describe("assertLocalCatCareDatabase", () => {
  it("allows the local cat_care database", () => {
    expect(() =>
      assertLocalCatCareDatabase("postgres://parker:parker@localhost:5433/cat_care"),
    ).not.toThrow();
    expect(() =>
      assertLocalCatCareDatabase("postgres://parker:parker@127.0.0.1:5432/cat_care"),
    ).not.toThrow();
  });

  it("rejects a remote host", () => {
    expect(() =>
      assertLocalCatCareDatabase("postgres://u:p@ep-example.neon.tech/cat_care"),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalCatCareDatabase("postgres://u:p@postgres:5432/cat_care"),
    ).toThrow(DatabaseGuardError);
  });

  it("rejects a remote host given through url parameters", () => {
    expect(() =>
      assertLocalCatCareDatabase(
        "postgres://parker:parker@localhost:5433/cat_care?host=remote.example.invalid",
      ),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalCatCareDatabase("postgres://parker:parker@localhost:5433/cat_care?host=/tmp"),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalCatCareDatabase("postgres://parker:parker@localhost:5433/cat_care?dbname=x"),
    ).not.toThrow();
  });

  it("rejects another database name on localhost", () => {
    expect(() =>
      assertLocalCatCareDatabase("postgres://parker:parker@localhost:5433/cat_care_other"),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalCatCareDatabase("postgres://parker:parker@localhost:5433/postgres"),
    ).toThrow(DatabaseGuardError);
  });

  it("rejects a missing or malformed url", () => {
    expect(() => assertLocalCatCareDatabase(undefined)).toThrow(DatabaseGuardError);
    expect(() => assertLocalCatCareDatabase("not a url")).toThrow(DatabaseGuardError);
  });
});
