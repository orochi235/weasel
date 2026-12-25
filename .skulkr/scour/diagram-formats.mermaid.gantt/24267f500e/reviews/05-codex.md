## Flowchart export loses the document's default connector width
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:135 (styles)
- scenario: Give the document theme a default connector width of 2 px and export an edge with no override. The default style writes only colors, the edge has no width delta, and its plain arrow carries no width. The exported edge should carry the 2 px width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: width omitted from the default style
- confidence: sure

## Flowchart export reduces a custom default dash pattern to Mermaid's dotted preset
- where: packages/diagram-formats/src/mermaid/flowchart/write.ts:135 (styles)
- scenario: Set the document theme's default connector dash to [8, 4]. An edge inheriting it gets dotted link syntax and no dash delta, so reimport uses DOTTED_DASH. The inherited pattern should survive as a default stroke-dasharray.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dash omitted from the default style
- confidence: sure

## Mermaid detection also claims DOT graphs with a block comment before the opening brace
- where: packages/diagram-formats/src/mermaid/format.ts:111 (bracedBody)
- scenario: Paste DOT with `graph LR` on its first line, `/* topology */` on the second, and `{ a -- b }` on the third. The DOT lexer recognizes the graph named LR, while the Mermaid detector sees a direction and stops looking for the brace at the block comment. Mermaid detection should exclude this DOT input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: brace probe skips line comments only
- confidence: sure

## Gantt export writes comma-bearing dates that its importer cannot read
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:43 (taskItems)
- scenario: Use the Gantt date format `MMM D, YYYY` and set a task's explicit start and end to `Jan 5, 2026` and `Jan 9, 2026`. The export reports success but the reader splits both date values at the commas and rejects the resulting four items. Export should convert the dates and format together or report that the dates cannot be represented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: date text written with the task field delimiter
- confidence: sure

## Gantt export reports dependency fallback even when another target survives
- where: packages/diagram-formats/src/mermaid/gantt/write.ts:32 (writableIds)
- scenario: Give the first task the id `a` and an implicit start, give a later task `b` an explicit date, then start a third task `after a b`. Export drops `a` and retains `after b`, yet warns that tasks naming a dropped id follow the preceding task or last a day. The warning should describe the surviving dependency and reserve fallback wording for references that become empty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: warning checks for any removed target
- confidence: sure

## Git graph export can collapse distinct branches into one
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:22 (spellings)
- scenario: After an initial commit, create branches named `release candidate` and `release\ncandidate` where the latter contains a line break, then export. The spelling table reserves two distinct names, but command formatting flattens the newline and writes both as the same quoted branch. Reimport fails on the duplicate. Branches and their references should share a unique spelling after line flattening.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uniqueness checked before newline normalization
- confidence: sure

## Git graph export can collapse distinct commit IDs into one
- where: packages/diagram-formats/src/mermaid/gitgraph/write.ts:67 (commandLine)
- scenario: Export consecutive commits with IDs `release candidate` and `release\ncandidate` where the latter contains a line break. Both ID attributes are written as `"release candidate"`, making reimport fail on the second commit. The exported IDs and any cherry-pick references should use the same disambiguated spellings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uniqueness checked before newline normalization
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/flowchart/write.ts
packages/diagram-formats/src/mermaid/format.ts
packages/diagram-formats/src/mermaid/gantt/parse.ts
packages/diagram-formats/src/mermaid/gantt/read.ts
packages/diagram-formats/src/mermaid/gantt/write.ts
packages/diagram-formats/src/mermaid/gitgraph/parse.ts
packages/diagram-formats/src/mermaid/gitgraph/read.ts
packages/diagram-formats/src/mermaid/gitgraph/write.ts

<!-- done: 7 findings, files read: 8 -->
