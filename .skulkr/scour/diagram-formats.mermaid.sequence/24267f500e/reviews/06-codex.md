## Participant aliases containing “as” break metadata parsing
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:59 (declaration)
- scenario: Import `participant A@{ type: actor, alias: "Alice as admin" }`. The alias splitter cuts inside the quoted metadata and the remaining head fails ID validation. It should import A with its actor outline and complete alias.
- evidence: read
- severity: medium
- size: function
- cause: alias delimiter matched inside metadata
- confidence: sure

## Autonumber stop and resume statements fail to import
- where: packages/diagram-formats/src/mermaid/sequence/read.ts:135 (SequenceReader.numbering)
- scenario: A sequence uses `autonumber`, sends a message, then uses `autonumber stop` before another message. The reader tries to convert `stop` to a number and throws. `autonumber resume` fails the same way. These commands should import with the existing warning for partial numbering.
- evidence: read
- severity: medium
- size: function
- cause: only off recognized as a control word
- confidence: sure

## A hyphenated sender can be split at the wrong arrow
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:47 (MESSAGE)
- scenario: Import `api-xray->>DB: Query`. The first match is the cross arrow `-x`, so the reader creates participants `api` and `ray->>DB` instead of recognizing the solid arrow from `api-xray` to `DB`.
- evidence: read
- severity: medium
- size: function
- cause: earliest arrow match accepts another arrow in the recipient
- confidence: sure

## Leading spaces can turn a box label into a color
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:99 (SequenceWriter.participants)
- scenario: Export an uncolored participant box labeled `  Red Team`. The writer sees the leading spaces and omits its protective transparent color. On import the statement parser trims those spaces, then reads red as the fill and Team as the label.
- evidence: read
- severity: medium
- size: line
- cause: color lookahead runs before reader-equivalent trimming
- confidence: sure

## Explicit transparent sequence fills revert to the theme fill
- where: packages/diagram-formats/src/mermaid/sequence/read.ts:23 (colorAndLabel)
- scenario: Export a region or participant box with `colors.fill: 'transparent'` and import it again. The reader discards the explicit fill and the renderer uses the theme's visible container fill. The explicit transparency should survive.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/write.ts
- size: function
- cause: explicit transparency and the box-label disambiguation token share one interpretation
- confidence: sure

## Open-headed synchronous messages silently become asynchronous
- where: packages/diagram-formats/src/mermaid/sequence/coverage.ts:33 (SEQUENCE_COVERAGE)
- scenario: A message with `head: 'open', async: false` exports as `-)` or `--)` with no warning. Both forms import with `async: true`. Export should warn that the synchronous setting cannot be carried by the open arrow.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/sequence/write.ts
- size: line
- cause: coverage accounts for losing async but not for adding it
- confidence: sure

## State notes can lose lines to the accessibility parser
- where: packages/diagram-formats/src/mermaid/state/write.ts:169 (StateWriter.noteLines)
- scenario: Export a note with rows `Deployment metadata` and `accTitle: internal label`. The second row is emitted literally. Import removes it from the note and can give the diagram the page name “internal label.” The line should remain note text.
- evidence: read
- severity: medium
- size: line
- cause: multiline notes escape the note terminator but not accessibility statements
- confidence: sure

## A separately declared composite state loses its alias
- where: packages/diagram-formats/src/mermaid/state/read.ts:76 (StateReader.walk)
- scenario: Import `state "Signed in" as Session` followed by a `state Session {` block. The alias is applied to a temporary draft because Session is already known to be composite, then the container is labeled Session. It should retain Signed in.
- evidence: read
- severity: medium
- size: function
- cause: state declarations update a throwaway draft for composite IDs
- confidence: sure

## A blank xychart title erases the front-matter title from the chart
- where: packages/diagram-formats/src/mermaid/xychart/read.ts:20 (readMermaidXychart)
- scenario: Import an xychart with front-matter title “Quarterly revenue” and `title ""`. The page name falls back to Quarterly revenue but the chart data has no title, so export loses it. The front-matter fallback should also supply the chart title.
- evidence: read
- severity: low
- size: line
- cause: page and chart use different title fallback rules
- confidence: sure

## Overlapping sequence boxes silently lose members on export
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:80 (SequenceWriter.participants)
- scenario: Export a sequence with boxes over A,B and B,C. The renderer draws both boxes across their full member spans. The writer assigns B exclusively to the first box and emits the second around C alone, with no warning. Export should disclose the lost membership when Mermaid cannot carry both spans.
- evidence: read
- severity: medium
- size: function
- cause: first-owner assignment suppresses later memberships without reporting them
- confidence: sure

## Created participants can silently move to another column
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:112 (SequenceWriter.participants)
- scenario: A sequence has column order A,B,C and a step creating B before its first message. Export declares A and C at the top and creates B later. Import puts B after C, changing the rendered column order. The order check excludes B from both sides and gives no warning.
- evidence: read
- severity: medium
- size: function
- cause: order validation excludes dynamically declared participants
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/sankey/write.ts
packages/diagram-formats/src/mermaid/sequence/coverage.ts
packages/diagram-formats/src/mermaid/sequence/parse.ts
packages/diagram-formats/src/mermaid/sequence/read.ts
packages/diagram-formats/src/mermaid/sequence/syntax.ts
packages/diagram-formats/src/mermaid/sequence/write.ts
packages/diagram-formats/src/mermaid/state/coverage.ts
packages/diagram-formats/src/mermaid/state/parse.ts
packages/diagram-formats/src/mermaid/state/read.ts
packages/diagram-formats/src/mermaid/state/write.ts
packages/diagram-formats/src/mermaid/timeline/read.ts
packages/diagram-formats/src/mermaid/timeline/write.ts
packages/diagram-formats/src/mermaid/xychart/parse.ts
packages/diagram-formats/src/mermaid/xychart/read.ts
packages/diagram-formats/src/mermaid/xychart/write.ts

<!-- done: 11 findings, files read: 15 -->
