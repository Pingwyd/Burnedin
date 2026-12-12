import { defineConfig } from "vitest/config";

/** Opt-in: `pnpm --filter @burnedin/sim calibrate`. Not part of `pnpm test`. */
export default defineConfig({
  test: { include: ["test/calibrate.ts"], testTimeout: 30 * 60_000, reporters: ["basic"] },
});
