import { defineConfig } from 'orval';

export default defineConfig({
  catCare: {
    input: {
      target: 'http://localhost:3005/openapi.json',
    },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated',
      schemas: 'src/api/generated/model',
      client: 'react-query',
      clean: true,
      override: {
        mutator: {
          path: 'src/api/mutator.ts',
          name: 'customInstance',
        },
      },
    },
  },
  catCareZod: {
    input: {
      target: 'http://localhost:3005/openapi.json',
    },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated-zod',
      client: 'zod',
      clean: true,
    },
  },
});
