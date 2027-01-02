import { http, HttpResponse } from "msw";

export const user = { id: "user-1", name: "Parker", email: "parker@example.com", image: null };
export const cat = { id: "cat-1", name: "Mimi", archivedAt: null };
export const catPath = `*/api/v1/cat-care/cats/${cat.id}`;

export const defaultHandlers = [
    http.get("*/api/v1/cat-care/auth/get-session", () => HttpResponse.json({ user })),
    http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([cat])),
    http.get(`${catPath}/players`, () => HttpResponse.json([user])),
    http.get(`${catPath}/visit-records`, () => HttpResponse.json([])),
    http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([])),
    http.get(`${catPath}/bowel-movements`, () => HttpResponse.json([])),
    http.get(`${catPath}/weight-records`, () => HttpResponse.json([])),
    http.get(`${catPath}/vomit-records`, () => HttpResponse.json([])),
];

export function failing(method: "get" | "post" | "put" | "patch" | "delete", path: string) {
    return http[method](path, () => HttpResponse.json({}, { status: 500 }));
}
