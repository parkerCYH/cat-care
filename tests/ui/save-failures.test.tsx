import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, bowel, vomit, fluid, blood, cats, retry } = messages.zh;
const at = "2026-01-02T03:04:00.000Z";
const owner = { recordedBy: player.id, measuredBy: player.id, createdBy: player.id };

const bowelRecord = { id: "bowel-1", recordedAt: at, stoolType: null, isAbnormal: false, notes: "軟", ...owner };
const vomitRecord = { id: "vomit-1", recordedAt: at, vomitType: "hairball", vomitTypeOther: null, notes: "早上", ...owner };
const fluidRecord = {
    id: "fluid-1",
    injectedAt: at,
    injectedBy: player.id,
    site: "other",
    siteOther: "背",
    fluidType: "other",
    fluidTypeOther: "生理食鹽水",
    volumeMl: 100,
    notes: null,
    ...owner,
};

const submit = () => document.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
const firstChoice = () => document.querySelector<HTMLButtonElement>('form button[type="button"]')!;
const notes = () => document.querySelector("textarea")!;

async function expectStays(message: string, pathname: () => string, path: string) {
    expect(await screen.findByText(message)).toBeTruthy();
    expect(pathname()).toBe(path);
}

test("新增排便失敗", async () => {
    server.use(failing("post", `${catPath}/*`));
    const { actor, pathname } = await openPage("/bowel/new");
    await screen.findByRole("button", { name: common.save });
    await actor.type(notes(), "偏軟");
    await actor.click(submit());

    await expectStays(bowel.createFailed, pathname, "/bowel/new");
    expect(notes().value).toBe("偏軟");
});

test("新增嘔吐失敗", async () => {
    server.use(failing("post", `${catPath}/*`));
    const { actor, pathname } = await openPage("/vomit/new");
    await screen.findByRole("button", { name: common.save });
    const select = document.querySelector("select")!;
    await actor.selectOptions(select, select.options[1].value);
    await actor.click(submit());

    await expectStays(vomit.createFailed, pathname, "/vomit/new");
    expect(select.value).toBe(select.options[1].value);
});

test("新增點滴失敗", async () => {
    server.use(failing("post", `${catPath}/*`));
    const { actor, pathname } = await openPage("/fluid-injection/new");
    await screen.findByRole("button", { name: common.save });
    await actor.click(firstChoice());
    const volume = document.querySelector<HTMLInputElement>('input[type="number"]')!;
    await actor.type(volume, "100");
    const select = document.querySelector("select")!;
    await actor.selectOptions(select, select.options[1].value);
    await actor.click(submit());

    await expectStays(fluid.createFailed, pathname, "/fluid-injection/new");
    expect(volume.value).toBe("100");
});

test("新增驗血失敗", async () => {
    server.use(failing("post", `${catPath}/*`));
    const { actor, pathname } = await openPage("/bloodwork/new");
    await screen.findByRole("button", { name: common.save });
    const value = document.querySelector<HTMLInputElement>('input[type="number"]')!;
    await actor.type(value, "133");
    await actor.click(submit());

    await expectStays(blood.createFailed, pathname, "/bloodwork/new");
    expect(value.value).toBe("133");
});

test("新增貓咪失敗", async () => {
    server.use(failing("post", "*/api/v1/cat-care/cats"));
    const { actor, pathname } = await openPage("/cats/new");
    const name = await screen.findByLabelText(cats.name);
    await actor.type(name, "Momo");
    await actor.click(submit());

    await expectStays(cats.createFailed, pathname, "/cats/new");
    expect((name as HTMLInputElement).value).toBe("Momo");
});

test.each([
    ["排便", "bowel", "bowel-movements", bowelRecord, bowel.saveFailed],
    ["嘔吐", "vomit", "vomit-records", vomitRecord, vomit.saveFailed],
    ["點滴", "fluid-injection", "fluid-injections", fluidRecord, fluid.saveError],
])("儲存%s失敗", async (_name, page, resource, record, message) => {
    server.use(
        http.get(`${catPath}/${resource}`, () => HttpResponse.json([record])),
        http.get(`${catPath}/${resource}/${record.id}`, () => HttpResponse.json(record)),
        failing("patch", `${catPath}/*`),
    );
    const { actor, pathname } = await openPage(`/${page}/${record.id}/edit`);
    await screen.findByRole("button", { name: common.save });
    await actor.clear(notes());
    await actor.type(notes(), "改過");
    await actor.click(submit());

    await expectStays(message, pathname, `/${page}/${record.id}/edit`);
    expect(notes().value).toBe("改過");
});

test("儲存貓咪失敗", async () => {
    server.use(
        http.get(catPath, () => HttpResponse.json({ id: "cat-1", name: "Mimi", archivedAt: null, birthdate: null, notes: null })),
        failing("patch", catPath),
    );
    const { actor, pathname } = await openPage("/cats/cat-1/edit");
    const name = await screen.findByLabelText(cats.name);
    await actor.type(name, "2");
    await actor.click(submit());

    await expectStays(cats.saveFailed, pathname, "/cats/cat-1/edit");
    expect((name as HTMLInputElement).value).toBe("Mimi2");
});

test.each([
    ["嘔吐", "vomit", "vomit-records", vomitRecord],
    ["點滴", "fluid-injection", "fluid-injections", fluidRecord],
])("刪除%s失敗", async (_name, page, resource, record) => {
    server.use(
        http.get(`${catPath}/${resource}`, () => HttpResponse.json([record])),
        http.get(`${catPath}/${resource}/${record.id}`, () => HttpResponse.json(record)),
        failing("delete", `${catPath}/*`),
    );
    const { actor, pathname } = await openPage(`/${page}/${record.id}`);
    await actor.click(await screen.findByRole("button", { name: common.delete }));
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: common.delete }));

    await expectStays(common.deleteFailed, pathname, `/${page}/${record.id}`);
});

test("刪除排便失敗後重試成功", async () => {
    const kept = { ...bowelRecord, id: "bowel-2" };
    let records = [bowelRecord, kept];
    let attempts = 0;
    server.use(
        http.get(`${catPath}/bowel-movements`, () => HttpResponse.json(records)),
        http.get(`${catPath}/timeline`, () =>
            HttpResponse.json({ items: records.map((item) => ({ ...item, type: "bowel" })), previousDate: null }),
        ),
        http.delete(`${catPath}/bowel-movements/${bowelRecord.id}`, () => {
            attempts += 1;
            if (attempts === 1) return HttpResponse.json({}, { status: 500 });
            records = [kept];
            return new HttpResponse(null, { status: 204 });
        }),
    );
    const { actor, pathname } = await openPage(`/bowel/${bowelRecord.id}`);
    await actor.click(await screen.findByRole("button", { name: common.delete }));
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: common.delete }));
    await expectStays(common.deleteFailed, pathname, `/bowel/${bowelRecord.id}`);

    await actor.click(screen.getByRole("button", { name: retry.clickToRetry }));

    await waitFor(() => expect(pathname()).toBe("/history"));
    await waitFor(() => expect(document.querySelector(`a[href="/bowel/${kept.id}"]`)).toBeTruthy());
    expect(document.querySelector(`a[href="/bowel/${bowelRecord.id}"]`)).toBeNull();
});
