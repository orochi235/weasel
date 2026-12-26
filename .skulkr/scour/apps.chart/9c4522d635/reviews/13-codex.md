## A second chart dev server shares the first server's optimizer cache
- where: apps/chart/vite.config.ts:22 (defineConfig)
- scenario: Start chart on its default port, then start a second copy from the same checkout with `WAKE_EXTRA=33465 WEASEL_VITE_CACHE_DIR=/tmp/weasel-chart-extra npm run dev:chart -- --port 33465`. The chart config ignores the cache override that the site and Draw honor. Both servers write `node_modules/.vite-chart`, so a forced optimization on the second server can replace dependency chunks the first server is still serving. The two servers should use the requested separate caches.
- evidence: read
- severity: low
- fix: apps/chart/vite.config.ts
- size: line
- cause: fixed cache directory ignores the cache override
- confidence: sure

## Files read
apps/chart/icons/actions.mjs
apps/chart/icons/index.mjs
apps/chart/vite.config.ts
<!-- done: 1 findings, files read: 3 -->
