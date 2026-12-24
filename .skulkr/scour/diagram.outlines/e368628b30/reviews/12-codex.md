## A stadium loses most of its row width when widened to a square
- where: packages/diagram/src/outlines/flowchart.ts:107 (stadium.content)
- scenario: Widen a 99×100 terminator to 100×100 at fixed height. The content width drops from about 92.9 px to 35.4 px, so a row that had ample room can suddenly overflow even though the silhouette got wider. The content region should transition continuously through the square.
- evidence: read
- severity: medium
- size: function
- cause: axis switch transposes an asymmetric content rectangle
- confidence: sure

## A collapsed filled mark passes the empty-path check
- where: packages/diagram/src/outlines/fromD.ts:13 (parseUnitD)
- scenario: A diagram mark with a fill, no stroke, and unit path data `M0.5 0.5L0.5 0.5Z` can come from collapsing a line's endpoints in an editor. The line opcode makes validation succeed even though the path has collapsed to a point and the mark paints nothing. The documented mark validation should report the empty drawing.
- evidence: read
- severity: low
- fix: packages/diagram/src/marks.ts
- size: function
- cause: empty-path validation uses opcodes alone and has no paint context
- confidence: sure

## A narrow UML component gives rows zero width even below its glyph
- where: packages/diagram/src/outlines/modeling.ts:35 (component.content)
- scenario: Resize a component to 28×100. The glyph scale becomes 28/29 and the reserved side consumes all 28 px across the entire content height. The glyph itself ends about 17.4 px from the top, leaving over 80 px of empty body where a short centered label could fit. The returned zero-width box leaves even that label no layout room.
- evidence: read
- severity: medium
- size: design
- cause: top-right glyph reservation runs the full height
- confidence: sure

## The sequence entity's circle floats above its baseline
- where: packages/diagram/src/outlines/participants.ts:24 (entity)
- scenario: A sequence participant with outline `entity` draws its circle down to 0.87 of the figure height, but the rule is at 0.97. A 48 px figure leaves a 4.8 px gap between the circle and the line it is meant to rest on.
- evidence: read
- severity: low
- size: line
- cause: baseline coordinate differs from the circle's bottom
- confidence: sure

## Files read

packages/diagram/src/outlines/bpmn.ts
packages/diagram/src/outlines/figures.ts
packages/diagram/src/outlines/flowchart.ts
packages/diagram/src/outlines/fromD.ts
packages/diagram/src/outlines/modeling.ts
packages/diagram/src/outlines/network.ts
packages/diagram/src/outlines/participants.ts
packages/diagram/src/outlines/states.ts
packages/diagram/src/outlines/storage.ts
packages/diagram/src/outlines/table.ts
packages/diagram/src/outlines/transpose.ts
packages/diagram/src/outlines/types.ts

<!-- done: 4 findings, files read: 12 -->
