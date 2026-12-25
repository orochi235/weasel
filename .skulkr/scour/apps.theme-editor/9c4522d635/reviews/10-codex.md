## A failed staging write leaves its partial temporary file behind
- where: apps/theme-editor/scripts/brand-colors.mjs:206 (writeTogether)
- scenario: Run the palette generator with enough free disk space to create a staging file but insufficient space to finish writing it. The write throws before the path is registered for cleanup, so the incomplete PID-suffixed file remains and consumes space on subsequent runs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cleanup registration follows the write
- confidence: sure

## Overlapping generator runs can publish palettes from different runs
- where: apps/theme-editor/scripts/brand-colors.mjs:221 (publish)
- scenario: Two invocations stage their files. A publishes LEGO and pauses, B publishes both palettes, then A publishes Copic. Both invocations succeed, but the final LEGO file came from B and Copic came from A. If one source changed between the two fetches, the result can differ from either generated pair.
- evidence: read
- severity: low
- fix:
- size: design
- cause: publication is unsynchronized across processes
- confidence: sure

## A caller's abort signal cannot cancel a palette request
- where: apps/theme-editor/scripts/brand-colors.mjs:15 (get)
- scenario: Pass a standard RequestInit with an already-aborted signal to cancel a request. The helper replaces the signal with its timeout and starts the request anyway. Cancellation should prevent the request while the timeout still bounds requests that proceed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: timeout replaces caller signal
- confidence: sure

## One changed LEGO swatch format can silently shrink the generated palette
- where: apps/theme-editor/scripts/brand-colors.mjs:87 (parseLego)
- scenario: Brickset serves the same Coral swatch as `background-color: rgb(255,128,102)` with a space after the colon while other rows retain the old format. The browser renders the same colour, but the parser skips Coral and the nonempty table passes the generation guard. The generated palette should retain Coral or generation should fail before replacing the existing file.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unrecognized solid swatches are treated as absent
- confidence: sure

## A Copic marker with a blank sampled colour silently disappears
- where: apps/theme-editor/scripts/brand-colors.mjs:122 (parseCopic)
- scenario: A source refresh leaves the named B00 marker and its number intact but supplies an empty extractedColor while other marker rows are valid. The truthiness filter skips B00 before hex validation, so generation succeeds and deletes that swatch. A numbered marker lacking a usable sample should trigger the same failure as one with a malformed nonempty sample.
- evidence: read
- severity: low
- fix:
- size: line
- cause: marker filtering also suppresses sample validation
- confidence: sure

## Files read
apps/theme-editor/icons/index.mjs
apps/theme-editor/scripts/brand-colors.d.mts
apps/theme-editor/scripts/brand-colors.mjs
apps/theme-editor/scripts/gen-brand-colors.mjs
apps/theme-editor/vite.config.ts
<!-- done: 5 findings, files read: 5 -->
