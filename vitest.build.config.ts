import { defineConfig } from "vitest/config";
import { buildTests } from "./vitest.api.config.js";

export default defineConfig({
    test: {
        environment: "node",
        include: buildTests,
        testTimeout: 30_000,
        hookTimeout: 30_000,
    },
});
