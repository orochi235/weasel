## Messages from a participant named title become page titles
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:88 (readStatement)
- scenario: `participant title as Title service` followed by `title->>API: Update` replaces the page title with the arrow and label and drops the message. Participants named link, links, properties, or details likewise lose outgoing messages to the menu recognizer.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/parse.ts
- size: function
- cause: command recognition treats arrow punctuation as a keyword separator
- confidence: sure

## The word “as” inside a metadata alias breaks participant import
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:59 (declaration)
- scenario: `participant A@{ "type": "database", "alias": "Storage as a Service" }` is split at the alias's “as”. The resulting incomplete metadata is passed to ID validation and throws instead of declaring the database.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/parse.ts
- size: function
- cause: alias separator matched inside metadata
- confidence: sure

## Transparent regions pick up the theme fill on import
- where: packages/diagram-formats/src/mermaid/sequence/read.ts:23 (colorAndLabel)
- scenario: A region authored with fill `transparent` exports as `rect transparent`. On import its fill override disappears and rendering uses the theme's container fill.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/read.ts, packages/diagram-formats/src/mermaid/sequence/write.ts
- size: function
- cause: the transparent placeholder also consumes explicit transparent fills
- confidence: sure

## Export moves nested state notes out of their composite
- where: packages/diagram-formats/src/mermaid/state/write.ts:154 (StateWriter.noteLines)
- scenario: A graph with a note and its attached state both in a composite exports the note at the top level. Import leaves the note outside the composite, losing the original membership.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/state/write.ts, packages/diagram-formats/src/mermaid/state/read.ts
- size: function
- cause: notes bypass scope traversal and the importer never records note membership
- confidence: sure

## Note connectors can turn a fork into a join on export
- where: packages/diagram-formats/src/mermaid/state/write.ts:53 (StateWriter.node)
- scenario: Import a fork with one incoming transition, two outgoing transitions, and a note attached to the fork. The reader adds a note-to-fork edge. The writer counts two incoming edges and exports a join even though only one incoming transition is emitted.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/state/write.ts
- size: line
- cause: fork classification counts edges the writer omits from transitions
- confidence: sure

## A blank title statement erases the XY chart title stored in front matter
- where: packages/diagram-formats/src/mermaid/xychart/read.ts:22 (readMermaidXychart)
- scenario: A chart with front matter titled “Sales” and a body line `title ""` gets a page named Sales through readPageName, but has no chart title and exports without Sales. The nonempty fallback should name both, as on timeline import.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/xychart/read.ts
- size: line
- cause: body title overwrites the fallback before plot data is built
- confidence: sure

## XY import warns that visible values are omitted
- where: packages/diagram-formats/src/mermaid/xychart/read.ts:38 (readMermaidXychart)
- scenario: Import `x-axis [Jan, Feb]` and `bar [10, 20, 30]`. The warning says the third value is not drawn, but the compiler adds a category labeled 3 and draws it.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/xychart/read.ts
- size: line
- cause: importer warning assumes explicit categories limit the number of bands
- confidence: sure

## Timeline period labels can become accessibility blocks on import
- where: packages/diagram-formats/src/mermaid/timeline/write.ts:32 (writeMermaidTimeline)
- scenario: A period labeled `accDescr {draft` with an event exports a line opening with that text. Import consumes it as an accessibility block and throws if no closing brace follows.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/timeline/write.ts
- size: line
- cause: brace-based accessibility syntax can survive period label escaping
- confidence: sure

## Sender activation moves to after the message on export
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:142 (SequenceWriter.steps)
- scenario: Set a message's activation to `from` through setMessageActivation. The source diagram opens the sender's activation at the message line and routes from its edge. The export emits `activate` after the message, so the reimported bar begins at a later row and the message routes from the inactive lifeline.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/write.ts, packages/diagram-formats/src/mermaid/sequence/coverage.ts
- size: function
- cause: standalone activation is treated as equivalent to a message flag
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

<!-- done: 9 findings, files read: 15 -->
