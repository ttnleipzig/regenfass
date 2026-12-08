import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import solid from "eslint-plugin-solid";

export default tseslint.config(
	{
		// Generated protocol bindings and vendored public assets.
		ignores: [
			"dist/**", "coverage/**", "test-results/**", "playwright-report/**",
			"src/libs/scp/**", "public/**",
		],
	},
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node },
		},
		rules: {
			// Existing adapters and test fixtures still use explicit any.
			"@typescript-eslint/no-explicit-any": "warn",
			"@typescript-eslint/no-unused-vars": ["error", {
				argsIgnorePattern: "^_",
				varsIgnorePattern: "^_",
				caughtErrorsIgnorePattern: "^_",
			}],
		},
	},
	{
		files: ["**/*.tsx"],
		...solid.configs["flat/typescript"],
		rules: {
			...solid.configs["flat/typescript"].rules,
			"solid/no-destructure": "warn",
		},
	},
	{
		files: ["src/test/setup.ts"],
		rules: { "@typescript-eslint/no-namespace": "off" },
	},
);
