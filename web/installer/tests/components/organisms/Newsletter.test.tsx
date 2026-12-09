import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@solidjs/testing-library";
import {
	LocaleProvider,
	Newsletter,
	brandDictDe,
	brandDictEn,
} from "@regenfass/brand";

const dictionaries = { de: brandDictDe, en: brandDictEn } as const;

const submitNewsletter = async (locale: "de" | "en", address: string) => {
	render(() => (
		<LocaleProvider initialLocale={locale}>
			<Newsletter endpoint="https://example.test/subscribe" />
		</LocaleProvider>
	));
	const form = document.querySelector("form#form-newsletter") as HTMLFormElement;
	const email = form.querySelector('input[name="email"]') as HTMLInputElement;
	email.value = address;
	await fireEvent.submit(form);
};

describe("Newsletter", () => {
	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	it("renders newsletter section", () => {
		const { container } = render(() => <Newsletter />);
		expect(container.querySelector("aside#newsletter")).toBeInTheDocument();
	});

	it("renders the translated newsletter content", () => {
		render(() => <Newsletter />);
		expect(screen.getByText(/Subscribe to the/)).toBeInTheDocument();
		expect(screen.getByText(/update newsletters/)).toBeInTheDocument();
		expect(
			screen.getByText(
				/If you would like to be informed about software updates/,
			),
		).toBeInTheDocument();
	});

	it("renders the listmonk form configuration", () => {
		const { container } = render(() => <Newsletter />);
		const form = container.querySelector("form#form-newsletter");

		expect(form).toBeInTheDocument();
		expect(form).toHaveClass("listmonk-form");
		expect(form).toHaveAttribute("method", "post");
		expect(form).toHaveAttribute(
			"action",
			"https://regenfass.eu/.netlify/functions/newsletter-subscribe",
		);
	});

	it("renders the required listmonk subscription fields", () => {
		const { container } = render(() => <Newsletter />);

		expect(container.querySelector('input[name="nonce"]')).toHaveAttribute(
			"type",
			"hidden",
		);
		expect(container.querySelector('input[name="email"]')).toHaveAttribute(
			"type",
			"email",
		);
		expect(container.querySelector('input[name="email"]')).toBeRequired();
		expect(container.querySelector('input[name="name"]')).not.toBeInTheDocument();
		expect(container.querySelector('input[name="l"]')).not.toBeInTheDocument();
		expect(container.querySelector('input[name="language"]')).toHaveValue("en");
		expect(container.querySelector('input[name="list"]')).toHaveValue("news-en");
	});

	it("sends the selected locale and shows the confirmation", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(JSON.stringify({ ok: true }), { status: 200 }),
		);
		render(() => (
			<LocaleProvider initialLocale="de">
				<Newsletter endpoint="https://example.test/subscribe" />
			</LocaleProvider>
		));

		const form = document.querySelector("form#form-newsletter") as HTMLFormElement;
		const email = form.querySelector('input[name="email"]') as HTMLInputElement;
		email.value = "test@example.com";
		await fireEvent.submit(form);

		expect(fetchMock).toHaveBeenCalledWith(
			"https://example.test/subscribe",
			expect.objectContaining({ method: "POST" }),
		);
		const request = fetchMock.mock.calls[0]?.[1];
		expect((request?.body as FormData).get("language")).toBe("de");
		expect((request?.body as FormData).get("list")).toBe("news-de");
		expect(await screen.findByRole("status")).toHaveTextContent("Fast fertig");
		fetchMock.mockRestore();
	});

	describe.each(["de", "en"] as const)("with the %s locale", (locale) => {
		const dict = dictionaries[locale];

		it("shows the full success text with the submitted email", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue(
				new Response(JSON.stringify({ ok: true }), { status: 200 }),
			);
			await submitNewsletter(locale, "test@example.com");

			const status = await screen.findByRole("status");
			expect(status).toHaveTextContent(dict.newsletter.successTitle);
			expect(status).toHaveTextContent(
				dict.newsletter.successBody.replace("{{email}}", "test@example.com"),
			);
		});

		it("shows the error text when the endpoint answers with an error", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue(
				new Response(JSON.stringify({ error: "failed" }), { status: 500 }),
			);
			await submitNewsletter(locale, "test@example.com");

			expect(await screen.findByRole("alert")).toHaveTextContent(dict.newsletter.error);
		});

		it("shows the error text when the request fails", async () => {
			vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network error"));
			await submitNewsletter(locale, "test@example.com");

			expect(await screen.findByRole("alert")).toHaveTextContent(dict.newsletter.error);
		});

		it("sends the locale and the matching news list", async () => {
			const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
				new Response(JSON.stringify({ ok: true }), { status: 200 }),
			);
			await submitNewsletter(locale, "test@example.com");

			const body = fetchMock.mock.calls[0]?.[1]?.body as FormData;
			expect(body.get("language")).toBe(locale);
			expect(body.get("list")).toBe(`news-${locale}`);
			expect(body.get("email")).toBe("test@example.com");
		});
	});

	it("renders the exact English success text", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(JSON.stringify({ ok: true }), { status: 200 }),
		);
		await submitNewsletter("en", "test@example.com");

		const status = await screen.findByRole("status");
		expect(status).toContainElement(
			screen.getByText(
				"We sent a confirmation email to test@example.com. Click the link in that email to finish your subscription.",
			),
		);
	});

	it("keeps the German and English newsletter texts in sync", () => {
		const deKeys = Object.keys(brandDictDe.newsletter).sort();
		const enKeys = Object.keys(brandDictEn.newsletter).sort();
		expect(deKeys).toEqual(enKeys);
		for (const value of [
			...Object.values(brandDictDe.newsletter),
			...Object.values(brandDictEn.newsletter),
		]) {
			expect(typeof value).toBe("string");
			expect(value.trim()).not.toBe("");
		}
	});

	it("renders a native submit control", () => {
		render(() => <Newsletter />);
		expect(screen.getByText("Subscribe").closest("button")).toHaveAttribute(
			"type",
			"submit",
		);
	});

	it("keeps the responsive newsletter layout", () => {
		const { container } = render(() => <Newsletter />);
		const flexContainer = container.querySelector("div.flex");
		const form = container.querySelector("form#form-newsletter");

		expect(flexContainer).toHaveClass("flex-col");
		expect(flexContainer).toHaveClass("gap-6");
		expect(form).toHaveClass("flex-col");
		expect(form).toHaveClass("sm:flex-row");
		expect(form).toHaveClass("sm:items-center");
	});
});
