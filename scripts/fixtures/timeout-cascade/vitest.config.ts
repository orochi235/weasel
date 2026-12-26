import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

const scripts = join(import.meta.dirname, '../..');

// A weasel jsdom project (the root vitest.config.ts), with only the setup files that bear on a timeout.
export default defineConfig({
  root: import.meta.dirname,
  cacheDir: join(tmpdir(), 'weasel-timeout-cascade'),
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    globals: true,
    include: ['cascade.test.ts'],
    setupFiles: [join(scripts, 'vitest-act-guard.setup.ts'), join(scripts, 'vitest-timeout-contain.setup.ts')],
  },
});
