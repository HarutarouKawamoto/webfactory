// Flat config shared by the factory code, the generated sites and their tests.
// The test rules are the "meta-verification" gate: they reject hollow tests
// (skipped, focused, assertion-free, mocked network) before a human reviews a spec PR.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";
import playwright from "eslint-plugin-playwright";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.astro/**",
      ".factory/**",
      ".lighthouseci/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        URL: "readonly",
        fetch: "readonly",
      },
    },
  },
  {
    // Generated sites: forbid the usual XSS / CSP foot-guns.
    files: ["sites/*/src/**/*.{ts,tsx,astro,js}"],
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "AssignmentExpression[left.property.name='innerHTML']",
          message:
            "Use textContent or JSX; innerHTML breaks the CSP/XSS guarantees.",
        },
        {
          selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
          message: "insertAdjacentHTML is not allowed in generated sites.",
        },
      ],
    },
  },
  {
    files: ["sites/*/tests/**/*.ts"],
    ...playwright.configs["flat/recommended"],
    rules: {
      ...playwright.configs["flat/recommended"].rules,
      "playwright/no-skipped-test": "error",
      "playwright/no-focused-test": "error",
      "playwright/expect-expect": "error",
      "playwright/no-conditional-in-test": "error",
      "playwright/no-conditional-expect": "error",
      "playwright/no-wait-for-timeout": "error",
      "playwright/no-force-option": "error",
      "no-restricted-properties": [
        "error",
        {
          object: "page",
          property: "route",
          message:
            "Mocking the network hides real failures; tests must hit the built site.",
        },
        {
          object: "test",
          property: "fixme",
          message: "test.fixme hides a failing requirement.",
        },
        {
          object: "test",
          property: "fail",
          message: "test.fail inverts a requirement.",
        },
      ],
    },
  },
  {
    files: [
      "sites/*/tests/unit/**/*.ts",
      "sites/*/tests/extra/**/*.test.ts",
      "factory/test/**/*.ts",
    ],
    rules: {
      "playwright/expect-expect": "off",
      "playwright/no-standalone-expect": "off",
    },
  },
);
