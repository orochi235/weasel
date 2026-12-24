## Escaping punctuation makes fallback serialization favor a shorter styled span
- where: packages/text/src/runs.ts:255 (runsToMarkdown)
- scenario: Use a custom grammar with one, two, and three asterisks for italic, bold, and underline respectively. Serialize italic "****" immediately followed by bold "hello". The same-delimiter boundary cannot toggle italic and bold together, so the writer has to drop one style. It keeps italic on four characters and drops bold on five because the escaped asterisks count as eight characters. Keeping bold would preserve styling on more of the authored text.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: fallback scores escaped output length
- confidence: sure

## Repeated flags silently cancel a custom marker's styling
- where: packages/text/src/runs.ts:137 (RunMarker)
- scenario: A caller composing marker flags from a shared bold preset and a bold-italic preset can declare a marker with flags ['bold', 'bold', 'italic']. With a two-tilde marker, parsing "~~hello~~" yields italic alone, even though the marker declares bold and italic. Writing a bold-italic run against that grammar likewise drops bold. The grammar should treat the marker's flags as a set or reject repetitions explicitly.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: marker flags are collected as a set by the writer and toggled individually by the reader
- confidence: sure

## Files read

packages/text/src/runs.ts
<!-- done: 2 findings, files read: 1 -->
