import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { onTimeout, timeoutRetries } from '../../vitest-timeout-retries.ts';

const timeouts = onTimeout();

// A weasel jsdom project (the root vitest.config.ts), with only what bears on a timeout.
export default defineConfig({
  root: import.meta.dirname,
  cacheDir: join(tmpdir(), 'weasel-timeout-cascade'),
  plugins: [timeoutRetries(timeouts)],
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    globals: true,
    include: ['*.test.ts'],
    retry: timeouts.retry,
    // Room for every test of loaded.test.ts at once.
    maxConcurrency: 20,
    setupFiles: [join(import.meta.dirname, '../../vitest-act-guard.setup.ts'), ...timeouts.contain, ...timeouts.realm],
  },
});
