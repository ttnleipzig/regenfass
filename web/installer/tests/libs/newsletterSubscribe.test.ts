import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../../../homepage/netlify/functions/newsletter-subscribe.ts";

const event = (body: string, origin = "http://localhost:5173") =>
	new Request("https://regenfass.eu/.netlify/functions/newsletter-subscribe", {
		method: "POST",
		headers: {
			Origin: origin,
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body,
	});

const ok = (data: unknown = true) =>
	new Response(JSON.stringify({ data }), { status: 200 });

const stubListmonkEnv = () => {
	vi.stubEnv("LISTMONK_URL", "https://news.example.test");
	vi.stubEnv("LISTMONK_API_USER", "api-user");
	vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
	vi.stubEnv("LISTMONK_NEWS_DE_LIST_ID", "7");
	vi.stubEnv("LISTMONK_NEWS_EN_LIST_ID", "8");
};

describe("newsletter-subscribe function", () => {
	beforeEach(() => {
		vi.stubGlobal("Netlify", {
			env: { get: (key: string) => process.env[key] },
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllEnvs();
	});

	it("creates a new German subscriber on the German list", async () => {
		stubListmonkEnv();
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(ok({ results: [] }))
			.mockResolvedValueOnce(ok());

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(
			/^https:\/\/news\.example\.test\/api\/subscribers\?query=/,
		);
		const [url, request] = fetchMock.mock.calls[1] ?? [];
		expect(url).toBe("https://news.example.test/api/subscribers");
		expect(request?.method).toBe("POST");
		expect(JSON.parse(String(request?.body))).toMatchObject({
			email: "person@example.com",
			lists: [7],
			attribs: { language: "de" },
			preconfirm_subscriptions: false,
		});
	});

	it("creates a new English subscriber on the English list", async () => {
		stubListmonkEnv();
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(ok({ results: [] }))
			.mockResolvedValueOnce(ok());

		const result = await handler(event("email=person%40example.com&language=en"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		const [url, request] = fetchMock.mock.calls[1] ?? [];
		expect(url).toBe("https://news.example.test/api/subscribers");
		expect(request?.method).toBe("POST");
		expect(JSON.parse(String(request?.body))).toMatchObject({
			email: "person@example.com",
			lists: [8],
			attribs: { language: "en" },
			preconfirm_subscriptions: false,
		});
	});

	it("adds an existing subscriber to a new language list and sends the opt-in mail", async () => {
		stubListmonkEnv();
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				ok({
					results: [
						{
							id: 12,
							email: "person@example.com",
							name: "Test Person",
							status: "enabled",
							attribs: { language: "de", source: "homepage" },
							lists: [{ id: 7, subscription_status: "confirmed" }],
						},
					],
				}),
			)
			.mockResolvedValueOnce(ok())
			.mockResolvedValueOnce(ok())
			.mockResolvedValueOnce(ok());

		const result = await handler(event("email=person%40example.com&language=en"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(4);

		const [updateUrl, update] = fetchMock.mock.calls[1] ?? [];
		expect(updateUrl).toBe("https://news.example.test/api/subscribers/12");
		expect(update?.method).toBe("PUT");
		expect(JSON.parse(String(update?.body))).toMatchObject({
			lists: [7],
			attribs: { language: "en", source: "homepage" },
		});

		const [listUrl, listAdd] = fetchMock.mock.calls[2] ?? [];
		expect(listUrl).toBe("https://news.example.test/api/subscribers/lists");
		expect(listAdd?.method).toBe("PUT");
		expect(JSON.parse(String(listAdd?.body))).toMatchObject({
			ids: [12],
			action: "add",
			target_list_ids: [8],
			status: "unconfirmed",
		});

		const [optinUrl, optin] = fetchMock.mock.calls[3] ?? [];
		expect(optinUrl).toBe("https://news.example.test/api/subscribers/12/optin");
		expect(optin?.method).toBe("POST");
	});

	it("does not send an opt-in mail to a blocklisted subscriber", async () => {
		stubListmonkEnv();
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				ok({
					results: [
						{
							id: 12,
							email: "person@example.com",
							name: "",
							status: "blocklisted",
							attribs: {},
							lists: [],
						},
					],
				}),
			)
			.mockResolvedValueOnce(ok())
			.mockResolvedValueOnce(ok());

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(fetchMock.mock.calls.map(([url]) => String(url))).not.toContain(
			"https://news.example.test/api/subscribers/12/optin",
		);
	});

	it("merges the language onto an existing subscriber who is already on the list", async () => {
		stubListmonkEnv();
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				ok({ results: [{ id: 12, lists: [{ id: 7, subscription_status: "confirmed" }] }] }),
			)
			.mockResolvedValueOnce(ok());

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		const [url, request] = fetchMock.mock.calls[1] ?? [];
		expect(url).toBe("https://news.example.test/api/subscribers/12");
		expect(request?.method).toBe("PUT");
		expect(JSON.parse(String(request?.body))).toMatchObject({
			lists: [7],
			attribs: { language: "de" },
		});
		const urls = fetchMock.mock.calls.map(([calledUrl]) => String(calledUrl));
		expect(urls).not.toContain("https://news.example.test/api/subscribers/lists");
		expect(urls).not.toContain("https://news.example.test/api/subscribers/12/optin");
	});

	it("rejects an invalid email before calling Listmonk", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch");
		const result = await handler(event("email=not-an-email&language=de"), {} as never);

		expect(result.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("rejects unsupported languages before calling Listmonk", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch");
		const result = await handler(event("email=person%40example.com&language=fr"), {} as never);

		expect(result.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("rejects a disallowed origin before calling Listmonk", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch");
		const result = await handler(
			event("email=person%40example.com&language=de", "https://evil.example.test"),
			{} as never,
		);

		expect(result.status).toBe(403);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
