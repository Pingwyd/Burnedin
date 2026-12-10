import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["scripts/**/*.mjs", "apps/web/vite.config.ts"],
    languageOptions: { globals: { console: "readonly", process: "readonly", URL: "readonly", setTimeout: "readonly" } },
  },
  {
    // ADR 0001: the sim stays free of browser globals and nondeterminism.
    files: ["packages/sim/src/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-globals": ["error", "window", "document", "navigator", "localStorage", "setTimeout", "setInterval", "fetch", "requestAnimationFrame"],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "The sim must be deterministic." },
        { object: "Date", property: "now", message: "The sim must be deterministic." },
        { object: "performance", property: "now", message: "The sim must be deterministic." },
      ],
    },
  },
);
