## Markdown fallback favors escaped punctuation over a longer styled span
- where: packages/text/src/runs.ts:255 (runsToMarkdown)
- scenario: Define a custom grammar with `*` for italic, `**` for bold, and `***` for underline. Serialize two runs, italic `**` followed by bold `abc`. No delimiter run toggles italic and bold together in this grammar, so one span must lose its styling. The fallback preserves italic on the two stars and drops bold on all three letters because escaping the stars makes the first span count as four characters. Scoring the authored text would preserve bold on the longer span.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: style-loss scoring uses escaped text lengths
- confidence: sure

## Files read
packages/text/src/runs.ts

<!-- done: 1 findings, files read: 1 -->
