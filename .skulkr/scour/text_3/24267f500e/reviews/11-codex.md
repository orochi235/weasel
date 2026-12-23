## Escaped delimiters make the writer drop styling from more visible text
- where: packages/text/src/runs.ts:255 (runsToMarkdown)
- scenario: Use a grammar with `*` for italic, `**` for bold, and `***` for underline. Serialize an italic run containing two literal asterisks followed by a bold run containing `cat`. The shared delimiter cannot switch directly from italic to bold, so the writer fits the styles. It treats the two asterisks as four units because each needs an escape, and drops bold across all three letters. Even if fitting keeps input runs whole, retaining bold would leave only two visible characters unstyled.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: Style-loss cost uses escaped output length.
- confidence: sure

## Splitting an italic run can preserve styling that the writer otherwise drops
- where: packages/text/src/runs.ts:253 (runsToMarkdown)
- scenario: Use a grammar with `*` for italic, `**` for bold, and `***` for underline. Write bold `Hello` followed by italic `world`. With one run for each word, the writer drops an entire word's style because the grammar has no direct bold-to-italic transition. Give it the same styled text with the italic word split into `w` and `orld` runs, as can happen when the first letter has its own fill. Now it can emit `**Hello**w*orld*`, leaving only one letter unstyled. The inline format ignores fill, so the input boundary should not determine how much italic survives.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: design
- cause: Fitting permits transitions only at authored run boundaries.
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 2 findings, files read: 1 -->
