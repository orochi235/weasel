## A failed palette write can leave a partial staging file
- where: apps/theme-editor/scripts/brand-colors.mjs:206 (writeTogether)
- scenario: Run the documented generator with enough disk space to create the Copic staging file but too little to finish writing it. The write throws before its path is registered for cleanup, so the partial file remains. A retry in a new Node process uses a different PID and leaves the old file behind.
- evidence: read
- severity: low
- size: line
- cause: cleanup registration follows the write
- confidence: sure

## Concurrent palette refreshes can leave tables from different runs
- where: apps/theme-editor/scripts/brand-colors.mjs:217 (publish)
- scenario: Run the documented generator twice while an upstream source changes. If the first run publishes LEGO, the second publishes both tables, and the first then publishes Copic, the resulting pair combines the second run's LEGO with the first run's Copic. Both commands can report success.
- evidence: read
- severity: low
- size: design
- cause: publication lacks a lock shared across processes
- confidence: sure

## LEGO parsing can borrow attributes from outside the color card
- where: apps/theme-editor/scripts/brand-colors.mjs:84 (parseLego)
- scenario: Brickset places another widget after a transparent color card and before the next set article, and that widget links to the Solid category. The parser sees that link in the same split block and can publish the transparent swatch as a solid color. Each name, RGB value, and category should come from within the same card.
- evidence: read
- severity: low
- size: function
- cause: split blocks extend beyond the closing article
- confidence: sure

## The fetch helper drops the caller's cancellation signal
- where: apps/theme-editor/scripts/brand-colors.mjs:15 (get)
- scenario: A caller passes a standard `RequestInit` containing an already-aborted signal. The helper replaces it with a fresh timeout signal, so it starts the request and can return a response despite cancellation. The declared fetch options should either honor cancellation or exclude the unsupported signal.
- evidence: read
- severity: low
- fix: apps/theme-editor/scripts/brand-colors.d.mts (if narrowing the accepted options)
- size: design
- cause: timeout signal overwrites caller signal
- confidence: sure

## Files read

apps/theme-editor/icons/index.mjs
apps/theme-editor/scripts/brand-colors.d.mts
apps/theme-editor/scripts/brand-colors.mjs
apps/theme-editor/scripts/gen-brand-colors.mjs
apps/theme-editor/vite.config.ts

<!-- done: 4 findings, files read: 5 -->
