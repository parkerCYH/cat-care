import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { bowel, vomit, fluid } = messages.zh;

beforeEach(() => {
    server.use(
        ...["bowel-movements", "vomit-records", "fluid-injections"].map((resource) =>
            http.get(`${catPath}/${resource}`, () => HttpResponse.json([])),
        ),
        ...["bowel-movements", "vomit-records", "fluid-injections"].map((resource) =>
            http.get(`${catPath}/${resource}/missing`, () => HttpResponse.json({}, { status: 404 })),
        ),
    );
});

test.each([
    ["/bowel/missing", bowel.notFound],
    ["/bowel/missing/edit", bowel.notFound],
    ["/vomit/missing", vomit.notFound],
    ["/vomit/missing/edit", vomit.notFound],
    ["/fluid-injection/missing", fluid.notFound],
    ["/fluid-injection/missing/edit", fluid.notFound],
])("找不到紀錄:%s", async (path, message) => {
    const { pathname } = await openPage(path);

    expect(await screen.findByText(message)).toBeTruthy();
    expect(pathname()).toBe(path);
});
