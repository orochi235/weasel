## The Stoat box glyph's straight edges spill into neighboring pixels at 16px

- where: apps/guide-stoat/icons/tools.mjs:7 (TOOLS.box)
- scenario: Open a Stoat chapter with the box tool on a 1× display. The chrome's 16px Icon inherits the 1.5-unit stroke, which becomes 1.2 device pixels on the 20-unit viewBox. Even with a centered edge, that stroke extends 0.1 pixel into each neighbor instead of occupying the single crisp row or column described by the glyph.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/icons.table.json, apps/guide-stoat/src/icons.table.ts
- size: line
- cause: inherited stroke width exceeds the pixel grid spacing
- confidence: sure

## Stoat's figure renderer and live dev server share the optimizer cache

- where: apps/guide-stoat/vite.config.ts:20 (defineConfig)
- scenario: Leave npm run dev:stoat running and run npm run build:guide after adding a chapter figure. scripts/guide-figures.mjs starts another Vite server using this config on an ephemeral port. Both servers use node_modules/.vite-stoat, so an optimizer rebuild by either server can replace chunks and metadata while the other is serving them, causing stale optimized-dependency requests during editing or figure capture.
- evidence: read
- severity: medium
- fix: scripts/guide-figures.mjs
- size: line
- cause: cache directory keyed by app only
- confidence: likely

## Files read

apps/guide-stoat/icons/index.mjs
apps/guide-stoat/icons/tools.mjs
apps/guide-stoat/vite.config.ts

<!-- done: 2 findings, files read: 3 -->
