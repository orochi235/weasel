## The Markdown writer can add emphasis to an unstyled run when a custom grammar cannot close the preceding span directly
- where: packages/text/src/runs.ts:251 (runsToMarkdown)
- scenario: Use the custom grammar with `*` for bold, `**` for italic and `***` for underline. Serialize 100 bold letters, then 100 bold-italic letters, then an unstyled period. Moving directly from bold-italic to plain would require a bold-plus-italic toggle, which the grammar cannot spell at one boundary. The fallback can turn off italic before the period and close bold after it. Its cost is 64 for adding bold to the period, versus at least 100 for dropping a flag from either preceding span. Reading the result back thus styles the period. The documented fallback drops flags when a change cannot be spelled.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: finite penalty for adding flags allows invented formatting
- confidence: sure

## Conflicting marker declarations silently make an advertised style unavailable
- where: packages/text/src/runs.ts:148 (RunGrammar)
- scenario: Follow the README's custom-grammar guidance and append a `**` marker for underline to the default markers while retaining its existing `**` marker for bold. Both calls accept the grammar, but the reader always chooses the earlier bold marker. The writer tries the declared underline marker, sees it read as bold, and emits plain text for an underline-only span. A conflicting spelling should be rejected when the grammar is read or written so the caller can correct it.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: duplicate delimiter and repeat pairs are accepted
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 2 findings, files read: 1 -->
