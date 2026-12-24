import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": at("./src"), "server-only": at("./tests/empty.ts") },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "./tests/database.ts",
    setupFiles: "./tests/setup.ts",
    // The database tests share tables, so files run one after another.
    fileParallelism: false,
  },
});
