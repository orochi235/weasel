import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { weaselAliases } from '../../scripts/vite-aliases.ts';

const root = resolve(import.meta.dirname, '../..');
const out = process.env.WEASEL_PERF_OUT;
const records: unknown[] = [];

// Its own config, as `vitest.chrome-colors.config.ts` is, so no correctness run picks the bench up.
export default defineConfig({
  root,
  resolve: { alias: weaselAliases(root) },
  test: {
    name: 'layout-box-bench',
    include: ['tests/perf/bench/layout-box.bench.browser.ts'],
    onConsoleLog(log) {
      for (const line of log.split('\n')) if (line.startsWith('BENCH ')) records.push(JSON.parse(line.slice(6)));
      if (out) writeFileSync(out, JSON.stringify({ records }));
    },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
});
