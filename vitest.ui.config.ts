import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
            "virtual:pwa-register/react": fileURLToPath(new URL("./tests/ui/pwa-register.ts", import.meta.url)),
        },
    },
    test: {
        environment: "./tests/ui/environment.ts",
        include: ["tests/ui/**/*.test.tsx"],
        setupFiles: ["./tests/ui/setup.ts"],
        testTimeout: 15_000,
    },
});
