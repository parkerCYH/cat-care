import { builtinEnvironments, type Environment } from "vitest/environments";

const environment: Environment = {
    name: "jsdom-with-node-abort",
    transformMode: "web",
    async setup(global, options) {
        const { AbortController, AbortSignal } = global;
        const jsdom = await builtinEnvironments.jsdom.setup(global, options);
        Object.assign(global, { AbortController, AbortSignal });
        return jsdom;
    },
};

export default environment;
