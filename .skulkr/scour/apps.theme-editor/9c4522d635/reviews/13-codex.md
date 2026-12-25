## A partial staging write leaves its temporary file behind
- where: apps/theme-editor/scripts/brand-colors.mjs:206 (writeTogether)
- scenario: The generator runs out of disk space partway through writing the Copic temporary file. The write throws after creating the file, but cleanup only removes the previously staged LEGO file. The partial Copic file should also be removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: staging cleanup registers paths only after successful writes
- confidence: sure

## Overlapping generator runs can publish a mixed pair of palettes
- where: apps/theme-editor/scripts/brand-colors.mjs:218 (publish)
- scenario: Two documented generator invocations overlap while an upstream palette is being updated. Run A publishes LEGO, run B publishes both tables, then run A publishes Copic. Both succeed and the final files come from different runs. Publishing the pair needs to be serialized across invocations.
- evidence: read
- severity: low
- fix:
- size: design
- cause: PID-specific temporary files provide no shared publication lock
- confidence: sure

## Caller cancellation is discarded by the fetch helper
- where: apps/theme-editor/scripts/brand-colors.mjs:15 (get)
- scenario: A typed caller supplies an already aborted signal in the declared RequestInit. The helper starts a request with its own timeout signal, so it can resolve successfully or wait for the full timeout when it should reject immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: timeout signal overwrites the request signal
- confidence: sure

## LEGO row matching can pick up a Solid link outside the colour article
- where: apps/theme-editor/scripts/brand-colors.mjs:84 (parseLego)
- scenario: The source page ends with a transparent colour card followed by a Solid filter or navigation link. The final split segment includes the trailing link, so the parser emits the transparent colour as solid if it passes the chroma filter. The Solid classification should use only the card's own markup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split segments extend beyond the closing article tag
- confidence: likely

## One failed restore stops rollback of the remaining targets
- where: apps/theme-editor/scripts/brand-colors.mjs:228 (publish)
- scenario: The second target's directory becomes unwritable after its original file is moved aside. Publishing its replacement fails, then restoring its backup also fails. The restore exception skips rollback of the first target in its still-writable directory and skips all temporary-file cleanup. The first target should still be restored and cleanup attempted independently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rollback and cleanup stop at the first secondary filesystem error
- confidence: sure

## Files read

apps/theme-editor/icons/index.mjs
apps/theme-editor/scripts/brand-colors.d.mts
apps/theme-editor/scripts/brand-colors.mjs
apps/theme-editor/scripts/gen-brand-colors.mjs
apps/theme-editor/vite.config.ts

<!-- done: 5 findings, files read: 5 -->
