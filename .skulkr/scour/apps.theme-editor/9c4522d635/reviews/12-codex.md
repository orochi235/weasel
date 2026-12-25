## A failed staging write leaves its partial file behind
- where: apps/theme-editor/scripts/brand-colors.mjs:206 (writeTogether)
- scenario: Run the generator with a nearly full disk. A write can create the temporary file and write part of the palette before failing with ENOSPC. The cleanup removes only earlier temporary files, leaving the failed file and its disk usage behind.
- evidence: read
- severity: low
- fix: apps/theme-editor/scripts/brand-colors.mjs
- size: function
- cause: cleanup registration follows the write
- confidence: sure

## A directory at a palette output path is moved aside and replaced by a file
- where: apps/theme-editor/scripts/brand-colors.mjs:222 (publish)
- scenario: A checkout has a directory in place of the generated palette file, for example after a mistaken mkdir on the output path. The generator successfully stages its sibling temporary file, renames the directory to the backup path, replaces it with generated text, and then throws when rmSync tries to remove the directory backup without recursive mode. An invalid target should be rejected with the directory and both palettes left in place.
- evidence: read
- severity: low
- fix: apps/theme-editor/scripts/brand-colors.mjs
- size: function
- cause: existing targets are backed up without checking their type
- confidence: sure

## The fetch helper ignores caller cancellation
- where: apps/theme-editor/scripts/brand-colors.mjs:15 (get)
- scenario: Call get with a RequestInit signal from an AbortController, then abort while waiting for the source. The request continues up to the internal deadline because get replaced the caller's signal. It should stop on either cancellation or the timeout.
- evidence: read
- severity: low
- fix: apps/theme-editor/scripts/brand-colors.mjs
- size: line
- cause: timeout signal overrides RequestInit.signal
- confidence: sure

## LEGO parsing can take a swatch from outside the colour card
- where: apps/theme-editor/scripts/brand-colors.mjs:84 (parseLego)
- scenario: The last solid Bright Blue card has its title and type link but no inline RGB swatch. A following sidebar contains a red inline RGB swatch. The split includes the sidebar in the Bright Blue block, so the generator emits a red hex for Bright Blue. A card without its own RGB should contribute no row.
- evidence: read
- severity: medium
- fix: apps/theme-editor/scripts/brand-colors.mjs
- size: function
- cause: card blocks end at the next matching opening tag
- confidence: sure

## Concurrent generator runs can publish palettes from different runs
- where: apps/theme-editor/scripts/brand-colors.mjs:217 (publish)
- scenario: Start the documented generator twice around an upstream refresh so the runs fetch different snapshots. After run A publishes LEGO, run B can publish both files before run A publishes Copic. Both runs succeed with run B's LEGO and run A's Copic on disk. Each successful publication should leave a pair from the same run.
- evidence: read
- severity: low
- fix: apps/theme-editor/scripts/brand-colors.mjs
- size: design
- cause: independent writers publish two targets without serialization
- confidence: sure

## Files read

apps/theme-editor/icons/index.mjs
apps/theme-editor/scripts/brand-colors.d.mts
apps/theme-editor/scripts/brand-colors.mjs
apps/theme-editor/scripts/gen-brand-colors.mjs
apps/theme-editor/vite.config.ts

<!-- done: 5 findings, files read: 5 -->
