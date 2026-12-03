import { defineWorkspace } from 'vitest/config'

export default defineWorkspace([
  {
    extends: './vite.config.ts',
    test: {
      name: 'unit',
      globals: true,
      environment: 'node',
      pool: 'threads',
      isolate: false,
      testTimeout: 10000,
      include: [
        'src/test/query-keys.test.ts',
        'src/test/query-client.test.ts',
        'src/test/components-color.test.ts',
      ],
    },
  },
  {
    extends: './vite.config.ts',
    test: {
      name: 'dom',
      globals: true,
      environment: 'jsdom',
      pool: 'threads',
      isolate: true,
      testTimeout: 10000,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
      exclude: [
        'src/test/query-keys.test.ts',
        'src/test/query-client.test.ts',
        'src/test/components-color.test.ts',
      ],
    },
  },
])
