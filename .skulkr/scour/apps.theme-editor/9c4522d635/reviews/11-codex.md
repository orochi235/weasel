## A failed staging write can leave a partial palette file on disk
- where: apps/theme-editor/scripts/brand-colors.mjs:206 (writeTogether)
- scenario: The documented generator runs out of disk space midway through writing the Copic temporary file → the original palettes survive, but the partial temporary file remains because cleanup only knows about writes that returned successfully.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: staging path registered after write
- confidence: sure

## LEGO parsing drops swatches when Brickset changes equivalent markup
- where: apps/theme-editor/scripts/brand-colors.mjs:84 (parseLego)
- scenario: Brickset emits a current solid swatch using `<article class="set">` while other swatches retain single quotes → the parser loses that article boundary and the generator can publish a nonempty palette missing the swatch. The quote style should preserve the same rows.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: exact source-text article delimiter
- confidence: sure

## An excluded LEGO swatch can abort palette generation
- where: apps/theme-editor/scripts/brand-colors.mjs:86 (parseLego)
- scenario: Brickset adds a pearl or transparent swatch whose title includes an HTML `&reg;` reference → decoding throws before the material filter skips the entry. The excluded swatch should have no effect on generating the solid palette.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: title decoded before eligibility check
- confidence: sure

## Overlapping regeneration runs can publish a mixed palette pair
- where: apps/theme-editor/scripts/brand-colors.mjs:217 (publish)
- scenario: Two invocations of the documented regeneration command fetch different snapshots. A installs LEGO and pauses, B installs both palettes and finishes, then A installs Copic → both runs succeed and the final pair contains B's LEGO and A's Copic. Each completed regeneration should install its own pair together.
- evidence: read
- severity: low
- fix:
- size: design
- cause: publication has no interprocess lock
- confidence: sure

## The fetch wrapper silently discards caller cancellation
- where: apps/theme-editor/scripts/brand-colors.mjs:15 (get)
- scenario: A caller using the declared RequestInit supplies a signal and aborts a palette fetch → the request continues until the server responds or the wrapper's timeout expires. The fetch should also honor the caller's signal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: timeout signal replaces caller signal
- confidence: sure

## Files read

apps/theme-editor/icons/index.mjs
apps/theme-editor/scripts/brand-colors.d.mts
apps/theme-editor/scripts/brand-colors.mjs
apps/theme-editor/scripts/gen-brand-colors.mjs
apps/theme-editor/vite.config.ts

<!-- done: 5 findings, files read: 5 -->
