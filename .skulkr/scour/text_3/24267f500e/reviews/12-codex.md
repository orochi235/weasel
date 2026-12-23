## Formatting loss depends on unrelated run boundaries
- where: packages/text/src/runs.ts:253 (runsToMarkdown)
- scenario: Use a custom grammar with `*` for bold, `**` for italic and `***` for underline. A single run containing `abc` in bold and italic loses at least one flag on every character. The same text and flags in three adjacent runs, such as when a separate paint style splits the text, can serialize as `*a**b*c**`, keeping bold on `a`, both flags on `b` and italic on `c`. The merged input can use that same spelling to preserve more of its formatting. The writer only gives the fallback a chance to change flags at existing run boundaries.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: design
- cause: fallback transitions are limited to authored run boundaries
- confidence: sure

## A repeated flag cancels a custom marker
- where: packages/text/src/runs.ts:137 (RunMarker.flags)
- scenario: Build a custom marker by concatenating two style bundles, `['bold', 'italic']` and `['bold', 'underline']`, into the flags for `!`. The resulting array typechecks and passes grammar validation. Reading `!Heading!` sets italic and underline but leaves bold off, even though the marker declares bold. The writer collects the requested flags as a set, so it also fails to write the heading with all three flags using that marker. The grammar should treat the repeated flag as one flag or reject the ambiguous definition.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: design
- cause: flag arrays are interpreted as sets by the writer and as parity by the reader
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 2 findings, files read: 1 -->
