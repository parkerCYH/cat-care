import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    test: {
        environment: "jsdom",
        include: ["tests/ui/**/*.test.tsx"],
        setupFiles: ["./tests/ui/setup.ts"],
        testTimeout: 15_000,
    },
});
