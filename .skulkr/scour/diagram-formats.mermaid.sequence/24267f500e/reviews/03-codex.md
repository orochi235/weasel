## Messages from participants named title or links are consumed as directives
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:88 (readStatement)
- scenario: Declare `participant title` and send `title->>Client: Ready`. The title branch changes the page name and drops the message. A sender named `links`, `link`, `properties`, or `details` similarly loses its message to menu handling.
- evidence: read
- severity: medium
- size: function
- cause: directive tests accept an arrow as a keyword delimiter
- confidence: sure

## Participant aliases containing “as” inside metadata can fail import
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:59 (declaration)
- scenario: `participant A@{ type: boundary, alias: "Act as proxy" }` splits inside the quoted alias, and the truncated metadata reaches participant ID validation and throws.
- evidence: read
- severity: medium
- size: function
- cause: alias delimiter scan ignores metadata boundaries
- confidence: sure

## Sequence header can consume a statement on the same line
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:153 (parseSequence)
- scenario: Reading `sequenceDiagram; A->>B: Ready` returns an empty sequence. The header branch silently discards everything following the keyword.
- evidence: read
- severity: medium
- size: function
- cause: header recognition ignores trailing content
- confidence: sure

## Notes declared inside composite states become top-level nodes
- where: packages/diagram-formats/src/mermaid/state/read.ts:127 (StateReader.note)
- scenario: In `state Run {`, declare `A` and `note right of A : Retry here` before the closing brace. The note's edge points to the nested state, but only A is placed in Run's membership, so the note lays out outside the composite.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/state/write.ts
- size: function
- cause: note placement ignores the enclosing scope
- confidence: sure

## An alias declaration for a composite state is discarded
- where: packages/diagram-formats/src/mermaid/state/read.ts:78 (StateReader.walk)
- scenario: `state "Order processing" as Run` followed by a separate `state Run {` block yields a container labeled `Run`. The alias is assigned to a temporary draft that is discarded because Run was identified as a composite.
- evidence: read
- severity: medium
- size: function
- cause: composite aliases are routed through node drafts
- confidence: sure

## Explicitly transparent sequence regions pick up the default fill
- where: packages/diagram-formats/src/mermaid/sequence/read.ts:23 (colorAndLabel)
- scenario: Import `rect transparent` around a message. The reader drops the explicit fill, and the region renderer paints it with the theme's container fill. Exporting a region with `colors.fill: 'transparent'` also runs into this loss on reimport.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/write.ts
- size: function
- cause: the sentinel for an omitted fill collides with an explicit color
- confidence: sure

## Activating the sender is exported after the message arrow
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:142 (SequenceWriter.steps)
- scenario: Export a message from Client to Server with `activate: 'from'`, as allowed by the sequence message activation editor. Sequence layout opens Client's bar before computing the arrow endpoint, but the exported standalone activation follows the arrow, so Mermaid draws that message from the unactivated sender. Move the activation ahead of the arrow to preserve the endpoint.
- evidence: read
- severity: medium
- size: line
- cause: sender activation is emitted in the post-message phase
- confidence: sure

## A value-axis bound set in the chart editor is discarded on export
- where: packages/diagram-formats/src/mermaid/xychart/write.ts:27 (yAxisLine)
- scenario: Set the y-axis minimum to 50 through the chart editor for a series near 100 and leave its maximum automatic. The writer drops the minimum, even though it could preserve the displayed range by pairing 50 with the chart's resolved maximum. Importing the exported chart can show a different baseline and scale.
- evidence: read
- severity: medium
- size: function
- cause: partial bounds are treated as wholly unrepresentable
- confidence: sure

## An unclosed quote in a category list becomes a category name
- where: packages/diagram-formats/src/mermaid/xychart/parse.ts:39 (listItems)
- scenario: Read `x-axis [Jan, "February, March]` and a three-value series. The scanner returns two categories, including the opening quote and comma in the second label, and the third value falls beyond the last category. The unclosed string should be reported at the axis line.
- evidence: read
- severity: low
- size: function
- cause: end-of-list handling ignores quote state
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
