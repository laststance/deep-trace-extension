import { defineConfig } from 'vitest/config'

/**
 * Limits Vitest to the source tests so compiled output is never re-run,
 * and writes the coverage reports consumed by Codecov and Fallow.
 */
export default defineConfig({
  test: {
    include: ['src/test/**/*.test.ts'],
    // Integration tests need a real VS Code window; `pnpm test:integration` runs them.
    exclude: ['out/**', 'node_modules/**', 'src/test/integration/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/test/**'],
      reporter: ['json', 'lcov', 'text-summary'],
    },
  },
})
