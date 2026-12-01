import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["examples/**/*.test.ts"],
    testTimeout: 15_000,
    reporters: ["verbose"],
  },
});
