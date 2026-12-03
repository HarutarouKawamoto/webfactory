import { defineConfig } from 'vitest/config';

// Root vitest config: runs the factory's own tests. Each generated site's unit tests are
// run by the gate runner with --root sites/<id>, so they are excluded here.
export default defineConfig({
  test: {
    include: ['factory/test/**/*.test.ts'],
    testTimeout: 120_000,
  },
});
