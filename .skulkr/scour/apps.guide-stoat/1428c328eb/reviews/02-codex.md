## The box glyph bleeds into adjacent pixels at 16px
- where: apps/guide-stoat/icons/tools.mjs:7 (TOOLS.box)
- scenario: Render the Box tool glyph at its documented 16px size on a 1× display. The inherited 1.5-unit stroke scales to 1.2 pixels. On the straight top edge, centered at 2.5 pixels, the ink spans 1.9 through 3.1 pixels, giving both neighboring rows partial coverage where the glyph specifies a single crisp row. The other straight edges and the label rule have the same stroke-width mismatch.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/icons.table.json
- size: line
- cause: pixel-centered geometry inherits a stroke wider than one pixel
- confidence: sure

## The figure server shares the interactive server's optimizer cache
- where: apps/guide-stoat/vite.config.ts:20 (defineConfig)
- scenario: Keep dev:stoat running while build:guide renders a newly added figure. The figure generator starts a second Vite server on a free port using this configuration, so both optimizers publish to the same cache. When the two optimize a different set of dependencies, one can replace the metadata and files the other's browser session is using. Each simultaneously running server needs its own optimizer cache.
- evidence: read
- severity: low
- fix: scripts/guide-figures.mjs
- size: line
- cause: cache directory is scoped to the app but shared by its two server roles
- confidence: likely

## Files read

apps/guide-stoat/icons/index.mjs
apps/guide-stoat/icons/tools.mjs
apps/guide-stoat/vite.config.ts
<!-- done: 2 findings, files read: 3 -->
