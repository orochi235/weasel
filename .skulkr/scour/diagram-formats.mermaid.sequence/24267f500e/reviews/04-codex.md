## Sequence messages from participants named Title or Link are swallowed
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:88 (readStatement)
- scenario: A declaration of Title followed by Title->>Bob: Hello replaces the page title instead of adding the message. Link, Links, Properties and Details used as senders take the menu-drop branch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unanchored statement prefix checks precede message recognition
- confidence: sure

## Participant metadata aliases containing “as” break declaration parsing
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:59 (declaration)
- scenario: participant A@{ alias: "Alice as admin" } should declare A with the given alias. The label scan cuts the metadata in half and id validation throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: suffix detection runs inside quoted metadata
- confidence: sure

## Sequence arrows silently turn synchronous open heads into asynchronous messages
- where: packages/diagram-formats/src/mermaid/sequence/coverage.ts:34 (SEQUENCE_COVERAGE)
- scenario: A message with head open and async false is written as -) or --) and imported with async true. Export reports no loss even though the flag cannot be preserved.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/sequence/write.ts
- size: line
- cause: async loss check covers only the true-to-false conversion
- confidence: sure

## Sequence export silently narrows multi-participant notes
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:126 (noteOver)
- scenario: A note over A, B, C exports only its endpoints, and a side note with several participants exports only one. Reimport loses the other references without an export warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: note arity reduction bypasses loss reporting
- confidence: sure

## State aliases on separate composite declarations disappear
- where: packages/diagram-formats/src/mermaid/state/read.ts:76 (walk)
- scenario: state "In progress" as Active followed by a separate state Active { ... } should give the composite the alias. The first declaration writes to a disposable draft and the resulting container is labeled Active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: standalone composite aliases use the leaf draft path
- confidence: sure

## Notes imported inside composite states lose their membership
- where: packages/diagram-formats/src/mermaid/state/read.ts:126 (note)
- scenario: A note right of Work inside a composite containing Work imports as a root-level node. Only Work is placed in the composite, leaving the note connector crossing the container.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: note creation omits membership registration
- confidence: sure

## State export turns unlabeled nodes into visible identifier labels
- where: packages/diagram-formats/src/mermaid/state/write.ts:57 (node)
- scenario: A plain state node with id idle and lines [] exports as idle. The reader supplies lines ['idle'], introducing a visible label on an intentionally unlabeled state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero lines share the bare-ID encoding
- confidence: sure

## Timeline export silently trims meaningful spaces from labels and events
- where: packages/diagram-formats/src/mermaid/timeline/write.ts:32 (writeMermaidTimeline)
- scenario: A period labeled "  Phase 1" with event "Hand-off  " returns from a round trip without either run of spaces. The writer explicitly trims the period label and leaves the event spaces exposed to the reader's trimming.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text at field boundaries is left unescaped
- confidence: sure

## Bare xychart titles leave Mermaid entity escapes visible
- where: packages/diagram-formats/src/mermaid/xychart/parse.ts:70 (statementOf)
- scenario: title Revenue #38; Costs imports with the literal #38; in the title while title "Revenue #38; Costs" imports with an ampersand. The bare title should decode its textual reference too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: entity decoding is conditional on quoting
- confidence: sure

## Sequence headers can swallow trailing statements or invalid text
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:153 (parseSequence)
- scenario: A file beginning with sequenceDiagram followed by a space and arbitrary text is accepted and everything past the header keyword on that line is discarded. For example sequenceDiagram Alice->>Bob: Hello yields no message and no invalid-header error.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header regex only checks the prefix
- confidence: sure

## Export declares created participants in step order instead of their original column order
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:106 (participants)
- scenario: With participants declared in order A, B, C and a create step for B, export declares A and C first and declares B at its creation. Reimport orders the columns A, C, B. The writer's order warning filters B from both comparisons, so the move is silent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: column-order loss check excludes the participants whose declaration moves
- confidence: sure

## Sequence box export silently discards later memberships
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:80 (participants)
- scenario: Boxes with members [A, B] and [B, C] export with B only in the first box. The second box still exists on reimport but loses B without any export warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: first-owner map silently collapses overlapping boxes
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

<!-- done: 12 findings, files read: 15 -->
