## A participant named title loses its spaced outgoing messages
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:88 (readStatement)
- scenario: After `participant title`, `title ->> API: ping` sets the page title and adds no message. The message should connect the two participants. Participant names such as link and details hit the same precedence problem.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: keyword prefixes take precedence over message syntax
- confidence: sure

## Typed participant aliases containing “as” break the declaration
- where: packages/diagram-formats/src/mermaid/sequence/parse.ts:59 (declaration)
- scenario: `participant API@{type: boundary, alias: "API as a service"}` splits inside the quoted alias, leaving an incomplete metadata head with whitespace that fails participant ID validation.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: alias separator matched inside metadata
- confidence: sure

## Export makes synchronous open-headed messages asynchronous
- where: packages/diagram-formats/src/mermaid/sequence/syntax.ts:24 (arrowOf)
- scenario: Export a solid open-headed message with `async: false`. The writer emits the async arrow and reimport sets `async: true` without a loss warning.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/coverage.ts
- size: line
- cause: coverage checks async loss in only one direction
- confidence: sure

## Aliases declared separately from a composite disappear
- where: packages/diagram-formats/src/mermaid/state/read.ts:77 (StateReader.walk)
- scenario: `state "Signed in" as Auth` followed by `state Auth {` with a child and closing brace imports a container labeled Auth. The first statement writes the alias into a temporary draft that is discarded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state declarations do not update composite drafts
- confidence: sure

## Notes inside composite states become top-level nodes
- where: packages/diagram-formats/src/mermaid/state/read.ts:124 (StateReader.note)
- scenario: A composite with a child Running and `note right of Running : Doing work` imports a connector to Running but puts the note node outside the composite. A note declared in a concurrent region likewise loses its region.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/state/write.ts
- size: function
- cause: note membership is never recorded or emitted
- confidence: sure

## Explicit transparent sequence fills turn into theme fills
- where: packages/diagram-formats/src/mermaid/sequence/read.ts:23 (colorAndLabel)
- scenario: Import `rect transparent` around a message or `box transparent Team` around a participant. The reader drops the fill, so sequence rendering uses the theme's tinted container fill. An explicit transparent fill should stay transparent.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sequence/write.ts
- size: function
- cause: transparent doubles as the absence of an override
- confidence: sure

## Sequence box export silently discards overlapping membership
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:80 (SequenceWriter.participants)
- scenario: Import two boxes that each explicitly declare participant API, then export. The reader records API in both boxes, but the writer assigns it to the first only and can remove the second box entirely without warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-box selection has no loss reporting
- confidence: sure

## Xychart accepts unclosed quotes in category lists
- where: packages/diagram-formats/src/mermaid/xychart/parse.ts:29 (listItems)
- scenario: `x-axis [Jan, "Feb]` has an unclosed category quote. The parser accepts it as a band axis with a literal quote in the second category. A broken category list should produce a line-numbered error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: list splitter does not check its final quote state
- confidence: sure

## A blank xychart title erases the chart's front matter title
- where: packages/diagram-formats/src/mermaid/xychart/read.ts:22 (readMermaidXychart)
- scenario: A chart with front matter `title: Sales` and a body statement `title ""` imports a page named Sales without a chart title. The same front matter supplies both titles when the empty statement is absent, and the page-name resolver already treats empty body titles as absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: chart title overwrite and page title fallback disagree
- confidence: sure

## An activation on a self-message starts below the loop after export and import
- where: packages/diagram-formats/src/mermaid/sequence/write.ts:142 (SequenceWriter.steps)
- scenario: A self-message from API to API with `activate: 'from'` starts the activation at the outgoing segment. Export writes a separate `activate API` after the message, so reimport starts the bar at the return segment. Sender and recipient are the same here, so the inline plus can preserve the position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sender activation is always written as a following statement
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

<!-- done: 10 findings, files read: 15 -->
