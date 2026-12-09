// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const templateDir = new URL(
	"../../../templates/listmonk/email-templates/",
	import.meta.url,
);
const read = (name: string) => readFileSync(new URL(name, templateDir), "utf8");

const templates = {
	"base.html": read("base.html"),
	"subscriber-optin.html": read("subscriber-optin.html"),
	"subscriber-optin-campaign.html": read("subscriber-optin-campaign.html"),
};
const optinTemplates = [
	"subscriber-optin.html",
	"subscriber-optin-campaign.html",
] as const;

const englishCondition = /^if\s+eq\s+\.Subscriber\.Attribs\.language\s+"en"$/;

/**
 * Collects the text of every `{{ if eq .Subscriber.Attribs.language "en" }}`
 * branch and of its `{{ else }}` branch, respecting nested actions.
 */
function languageBranches(source: string) {
	const tokens = source.split(/(\{\{-?\s*[\s\S]*?\s*-?\}\})/);
	const english: string[] = [];
	const german: string[] = [];
	for (let start = 0; start < tokens.length; start++) {
		if (!englishCondition.test(action(tokens[start]))) continue;
		let depth = 0;
		let target = english;
		let text = "";
		for (let index = start + 1; index < tokens.length; index++) {
			const current = action(tokens[index]);
			if (/^(if|with|range|define|block)\b/.test(current)) depth++;
			if (current === "end" && depth-- === 0) break;
			if (current === "else" && depth === 0) {
				target.push(text);
				target = german;
				text = "";
				continue;
			}
			text += tokens[index];
		}
		target.push(text);
	}
	return { english: english.join("\n"), german: german.join("\n") };
}

function action(token: string | undefined) {
	const match = token?.match(/^\{\{-?\s*([\s\S]*?)\s*-?\}\}$/);
	return match?.[1] ?? "";
}

describe("Listmonk opt-in templates", () => {
	it.each(Object.entries(templates))(
		"passes the template data to header and footer in %s",
		(_name, source) => {
			const calls = source.match(/\{\{-?\s*template\s+"(header|footer)"[^}]*\}\}/g) ?? [];
			for (const call of calls) {
				expect(call).toMatch(/template\s+"(header|footer)"\s+\.\s*-?\}\}/);
			}
		},
	);

	it("calls header and footer in the opt-in mail", () => {
		const source = templates["subscriber-optin.html"];
		expect(source).toMatch(/\{\{\s*template\s+"header"\s+\.\s*\}\}/);
		expect(source).toMatch(/\{\{\s*template\s+"footer"\s+\.\s*\}\}/);
	});

	it.each(optinTemplates)("has an English language branch in %s", (name) => {
		expect(templates[name]).toContain('eq .Subscriber.Attribs.language "en"');
	});

	it.each(optinTemplates)("translates the confirm button in %s", (name) => {
		const { english, german } = languageBranches(templates[name]);
		expect(english).toContain("Confirm subscription");
		expect(english).not.toContain("Anmeldung");
		expect(german).toContain("Anmeldung bestätigen");
		expect(german).not.toContain("Confirm");
	});

	it("translates the opt-in heading", () => {
		const { english, german } = languageBranches(templates["subscriber-optin.html"]);
		expect(english).toContain("Confirm your subscription");
		expect(german).toContain("Bestätige deine Anmeldung");
	});

	it("does not leave a space before the exclamation mark in the German greeting", () => {
		expect(templates["subscriber-optin.html"]).not.toContain(
			"Willkommen {{ .Subscriber.FirstName }}",
		);
		expect(templates["subscriber-optin.html"]).toContain(
			"Willkommen{{ with .Subscriber.FirstName }}, {{ . }}{{ end }}!",
		);
	});
});
