## Markdown export turns a rendered light run bold when its bold preset is overridden
- where: packages/text/src/runs.ts:183 (flagsOf)
- scenario: Export the light run from the range-formatting regression in packages/text/src/runs/flagRange.test.ts, `{ text: 'ab', fontWeight: 300, bold: true }` → the writer emits `**ab**` and the reader restores a bold run. The explicit weight wins over the preset in rendering, so the markdown should preserve the absence of bold even though it cannot preserve weight 300 exactly.
- evidence: read
- severity: medium
- fix: packages/text/src/runs.ts
- size: function
- cause: raw preset used in place of effective run boldness
- confidence: sure

## A custom marker can silently shadow another marker with the same spelling
- where: packages/text/src/runs.ts:132 (RunMarker)
- scenario: Merge two custom marker lists, one with a `~` delimiter repeated twice for strikethrough and one with the same spelling for underline → both definitions satisfy the declared grammar rules, but reading always uses the first and writing underlined text silently drops its underline. The ambiguous combined grammar should be rejected instead of accepting a marker that can never be read.
- evidence: read
- severity: low
- fix: packages/text/src/runs.ts, packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: no uniqueness check for delimiter and repeat
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 2 findings, files read: 1 -->
