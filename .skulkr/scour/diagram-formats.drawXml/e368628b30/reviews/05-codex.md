## Quoted greater-than signs in HTML tags leak markup into labels
- where: packages/diagram-formats/src/drawXml/cellText.ts:40 (htmlText)
- scenario: An HTML label containing `<span title="x > y">Ready</span>` imports with ` y">Ready` as its text instead of `Ready`, because stripping the opening tag stops inside the quoted attribute.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tag matching ignores attribute quotes
- confidence: sure

## Connector styles that disable automatic routing import as orthogonal
- where: packages/diagram-formats/src/drawXml/readStyle.ts:139 (routerOf)
- scenario: Import an edge with `edgeStyle=orthogonalEdgeStyle;noEdgeStyle=1;` and diagonal endpoints. Its draw.io style disables the orthogonal router, but import reinstates orthogonal routing and adds right-angle bends. The vocabulary ignores the override without warning.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/vocabulary.ts
- size: function
- cause: router selection ignores the disable flag
- confidence: sure

## Import ignores the stored collapse state of draw.io containers
- where: packages/diagram-formats/src/drawXml/cells.ts:70 (rawCell)
- scenario: Collapse a draw.io container with children and save it. The parent cell has `collapsed="1"` while its children's own visibility flags remain set. Import reads only the visibility flags and shows the collapsed container's children and their connectors.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/pageCells.ts
- size: function
- cause: ancestor visibility ignores collapse state
- confidence: sure

## Export uses the expanded height for a collapsed node
- where: packages/diagram-formats/src/drawXml/writePage.ts:126 (writePage)
- scenario: Export a node with a header, body rows, `height: 200` and `collapsed: true`, as exercised by the diagram header tests. The scene provides the collapsed height and the writer emits only the header text, but the XML geometry uses 200 instead of the visible height.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: authored height overrides the collapsed pose
- confidence: sure

## Swimlane header depths are silently lost outside pool detection
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)
- scenario: Import a swimlane container with a title and `startSize=100`. The value is accepted as read and can influence pool classification, but readRegion never preserves the header depth or warns that it was lost. The resulting diagram uses its own header depth.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: classification input marked as preserved appearance
- confidence: sure

## Exported lane stroke widths are reported as kept even though the writer replaces them
- where: packages/diagram-formats/src/drawXml/coverage.ts:58 (DRAW_COVERAGE)
- scenario: Export a pool with a lane whose colors specify strokeWidth 5. regionStyle substitutes LANE_STROKE_WIDTH before writing the lane, but coverage declares the width kept, so the supplied width is silently lost. The renderer likewise uses the fixed lane width, making this field inert for lanes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: common coverage for lane and container widths
- confidence: sure

## Exported end labels trigger generic alignment-loss warnings on reimport
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:130 (LABEL_KEYS)
- scenario: Export an edge with a source multiplicity and reimport the resulting file. The writer sets left and bottom alignment to position the multiplicity, then the reader reports that text set to one side was centered even though the label returns to the source-end slot. The paired target label gets the same treatment for right alignment.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: end labels use generic label loss rules
- confidence: sure

## Files read

packages/diagram-formats/src/drawXml/cellText.ts
packages/diagram-formats/src/drawXml/cells.ts
packages/diagram-formats/src/drawXml/coverage.ts
packages/diagram-formats/src/drawXml/format.ts
packages/diagram-formats/src/drawXml/mapping.ts
packages/diagram-formats/src/drawXml/pageCells.ts
packages/diagram-formats/src/drawXml/read.ts
packages/diagram-formats/src/drawXml/readPage.ts
packages/diagram-formats/src/drawXml/readStyle.ts
packages/diagram-formats/src/drawXml/style.ts
packages/diagram-formats/src/drawXml/vocabulary.ts
packages/diagram-formats/src/drawXml/write.ts
packages/diagram-formats/src/drawXml/writeEdge.ts
packages/diagram-formats/src/drawXml/writePage.ts
packages/diagram-formats/src/drawXml/writeStyle.ts
packages/diagram-formats/src/drawXml/writeXml.ts

<!-- done: 7 findings, files read: 16 -->
