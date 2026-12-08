import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler, { config } from "../../../homepage/netlify/functions/newsletter-subscribe.ts";

const event = (body: string) =>
	new Request("https://regenfass.eu/.netlify/functions/newsletter-subscribe", {
		method: "POST",
		headers: {
			Origin: "http://localhost:5173",
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body,
	});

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

	it("stores the selected language for a new subscriber", async () => {
		vi.stubEnv("LISTMONK_URL", "https://news.regenfass.eu");
		vi.stubEnv("LISTMONK_API_USER", "api-user");
		vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
		vi.stubEnv("LISTMONK_NEWS_EN_LIST_ID", "8");
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: { results: [] } }), { status: 200 }),
			)
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

		const result = await handler(event("email=person%40example.com&language=en"), {} as never);

		expect(result.status).toBe(200);
		const [, request] = fetchMock.mock.calls[1] ?? [];
		expect(JSON.parse(String(request?.body))).toMatchObject({
			email: "person@example.com",
			lists: [8],
			attribs: { language: "en" },
			preconfirm_subscriptions: false,
		});
		expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/optin"))).toBe(false);
	});

	it("merges the language onto an existing subscriber", async () => {
		vi.stubEnv("LISTMONK_URL", "https://news.regenfass.eu");
		vi.stubEnv("LISTMONK_API_USER", "api-user");
		vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
		vi.stubEnv("LISTMONK_NEWS_DE_LIST_ID", "7");
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: { results: [{ id: 12, lists: [{ id: 7, subscription_status: "confirmed" }] }] } }), { status: 200 }),
			)
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock.mock.calls[1]?.[0]).toBe("https://news.regenfass.eu/api/subscribers/12");
	expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toMatchObject({
			lists: [7],
		attribs: { language: "de" },
	});
	});

	it("adds an unlisted existing subscriber and sends the opt-in email", async () => {
		vi.stubEnv("LISTMONK_URL", "https://news.regenfass.eu");
		vi.stubEnv("LISTMONK_API_USER", "api-user");
		vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
		vi.stubEnv("LISTMONK_NEWS_DE_LIST_ID", "7");
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: { results: [{ id: 12, lists: [{ id: 8, subscription_status: "confirmed" }] }] } }), { status: 200 }),
			)
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(4);
		expect(fetchMock.mock.calls[2]?.[0]).toBe("https://news.regenfass.eu/api/subscribers/lists");
		expect(fetchMock.mock.calls[2]?.[1]?.method).toBe("PUT");
		expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toMatchObject({
			ids: [12],
			action: "add",
			target_list_ids: [7],
			status: "unconfirmed",
		});
		expect(fetchMock.mock.calls[3]?.[0]).toBe("https://news.regenfass.eu/api/subscribers/12/optin");
		expect(fetchMock.mock.calls[3]?.[1]?.method).toBe("POST");
	});

	it("resends the opt-in email to an unconfirmed subscriber", async () => {
		vi.stubEnv("LISTMONK_URL", "https://news.regenfass.eu");
		vi.stubEnv("LISTMONK_API_USER", "api-user");
		vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
		vi.stubEnv("LISTMONK_NEWS_DE_LIST_ID", "7");
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: { results: [{ id: 12, lists: [{ id: 7, subscription_status: "unconfirmed" }] }] } }), { status: 200 }),
			)
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/api/subscribers/lists"))).toBe(false);
		expect(fetchMock.mock.calls[2]?.[0]).toBe("https://news.regenfass.eu/api/subscribers/12/optin");
		expect(fetchMock.mock.calls[2]?.[1]?.method).toBe("POST");
	});

	it("sends no opt-in email to a confirmed subscriber", async () => {
		vi.stubEnv("LISTMONK_URL", "https://news.regenfass.eu");
		vi.stubEnv("LISTMONK_API_USER", "api-user");
		vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
		vi.stubEnv("LISTMONK_NEWS_DE_LIST_ID", "7");
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: { results: [{ id: 12, lists: [{ id: 7, subscription_status: "confirmed" }] }] } }), { status: 200 }),
			)
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/optin"))).toBe(false);
	});

	it("returns 502 without logging the email when the opt-in call fails", async () => {
		vi.stubEnv("LISTMONK_URL", "https://news.regenfass.eu");
		vi.stubEnv("LISTMONK_API_USER", "api-user");
		vi.stubEnv("LISTMONK_API_TOKEN", "api-token");
		vi.stubEnv("LISTMONK_NEWS_DE_LIST_ID", "7");
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		vi.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: { results: [{ id: 12, lists: [{ id: 7, subscription_status: "unconfirmed" }] }] } }), { status: 200 }),
			)
			.mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify({ message: "Internal error" }), { status: 500 }));

		const result = await handler(event("email=person%40example.com&language=de"), {} as never);

		expect(result.status).toBe(502);
		expect(await result.json()).toEqual({ error: "Subscription service unavailable" });
		expect(errorSpy).toHaveBeenCalled();
		const logged = errorSpy.mock.calls.map((args) => args.map((arg) => String(arg)).join(" ")).join("\n");
		expect(logged).not.toContain("person@example.com");
	});

	it("rate-limits requests per client IP without changing the function URL", () => {
		expect(config.rateLimit).toEqual({ windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] });
		expect(config).not.toHaveProperty("path");
	});

	it("rejects unsupported languages before calling Listmonk", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch");
		const result = await handler(event("email=person%40example.com&language=fr"), {} as never);

		expect(result.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
