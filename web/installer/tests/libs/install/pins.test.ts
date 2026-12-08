import { describe, expect, it } from "vitest";
import {
	isValidPinValue,
	normalizePinValue,
	parsePinsDescription,
} from "@/libs/install/pins.ts";

describe("parsePinsDescription", () => {
	it("parses keys, capabilities and defaults", () => {
		expect(
			parsePinsDescription("hcsr04EchoPin:input:47,hcsr04TriggerPin:output:48"),
		).toEqual([
			{ key: "hcsr04EchoPin", capability: "input", defaultPin: 47 },
			{ key: "hcsr04TriggerPin", capability: "output", defaultPin: 48 },
		]);
	});

	it("treats an empty default as no default", () => {
		expect(parsePinsDescription("pressureSensorPin:analog:")).toEqual([
			{ key: "pressureSensorPin", capability: "analog", defaultPin: null },
		]);
	});

	it("returns no pins for an empty description", () => {
		expect(parsePinsDescription("")).toEqual([]);
	});

	it("skips malformed entries but keeps the rest", () => {
		expect(
			parsePinsDescription("broken,fooPin:pwm:3,barPin:input:2"),
		).toEqual([{ key: "barPin", capability: "input", defaultPin: 2 }]);
	});
});

describe("isValidPinValue", () => {
	it.each(["", "none", "0", "7", "48"])("accepts %j", (value) => {
		expect(isValidPinValue(value)).toBe(true);
	});

	it.each(["-1", "4.5", "abc", "123", "gpio7", "None"])(
		"rejects %j",
		(value) => {
			expect(isValidPinValue(value)).toBe(false);
		},
	);
});

describe("normalizePinValue", () => {
	it("trims and lowercases", () => {
		expect(normalizePinValue("  NONE ")).toBe("none");
	});
});
