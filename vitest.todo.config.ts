import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [".pi/extensions/todo/**/*.test.ts"],
    environment: "node",
    testTimeout: 30000,
  },
  resolve: {
    alias: [
      { find: /^@earendil-works\/pi-coding-agent$/, replacement: "./packages/coding-agent/src/index.ts" },
      { find: /^@earendil-works\/pi-tui$/, replacement: "./packages/tui/src/index.ts" },
    ],
  },
});
