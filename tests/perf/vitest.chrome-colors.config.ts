import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { weaselAliases } from '../../scripts/vite-aliases.ts';
import { HOST_GPU_ARGS } from '../../scripts/chromium-gpu-args.ts';

const root = resolve(import.meta.dirname, '../..');
const out = process.env.WEASEL_PERF_OUT;
const records: unknown[] = [];

// Its own config, as `vitest.kernel3d-lines.config.ts` is, so no correctness run picks the bench up.
export default defineConfig({
  root,
  resolve: { alias: weaselAliases(root) },
  plugins: [react()],
  test: {
    name: 'chrome-colors-bench',
    include: ['tests/perf/bench/chrome-colors.bench.browser.ts'],
    onConsoleLog(log) {
      for (const line of log.split('\n')) if (line.startsWith('BENCH ')) records.push(JSON.parse(line.slice(6)));
      if (out) writeFileSync(out, JSON.stringify({ records }));
    },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ launchOptions: { args: [...HOST_GPU_ARGS, '--use-angle=metal'] } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});
