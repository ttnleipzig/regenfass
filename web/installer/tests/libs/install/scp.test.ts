// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readField, readOptionalField, SCPAdapter } from "@/libs/install/scp.ts";

const fakeDevice = (respond: (request: string) => string) => {
	let push: (chunk: Uint8Array) => void = () => {};
	const readable = new ReadableStream<Uint8Array>({
		start(controller) {
			push = (chunk) => controller.enqueue(chunk);
		},
	});
	const writable = new WritableStream<Uint8Array>({
		write(chunk) {
			const request = new TextDecoder().decode(chunk).trim();
			push(new TextEncoder().encode(`${respond(request)}\n`));
		},
	});
	return new SCPAdapter(readable, writable);
};

describe("readOptionalField", () => {
	it("returns the value when the device knows the key", async () => {
		const adapter = fakeDevice(() => "pins=hcsr04EchoPin:input:47");
		await expect(readOptionalField(adapter, "pins")).resolves.toBe(
			"hcsr04EchoPin:input:47",
		);
	});

	it("returns null when the device answers with an error", async () => {
		const adapter = fakeDevice(() => "error=invalid key");
		await expect(readOptionalField(adapter, "pins")).resolves.toBeNull();
	});
});

describe("SCPAdapter on a lost device", () => {
	const lostDevice = () => {
		const readable = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.error(new DOMException("The device has been lost.", "NetworkError"));
			},
		});
		const writable = new WritableStream<Uint8Array>();
		return new SCPAdapter(readable, writable);
	};

	it("fails the read once instead of retrying forever", async () => {
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		await expect(readField(lostDevice(), "version")).rejects.toThrow(
			"Failed to read field version",
		);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(consoleError).toHaveBeenCalledTimes(1);
		consoleError.mockRestore();
	});

	it("resolves optional reads to null", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		await expect(readOptionalField(lostDevice(), "pins")).resolves.toBeNull();
		vi.restoreAllMocks();
	});
});
