## Indentation between HTML blocks introduces blank label rows
- where: packages/diagram-formats/src/drawXml/cellText.ts:34 (htmlText)
- scenario: An HTML cell value of `<div>One</div> <div>Two</div>` imports as three rows with a blank middle row. The closing div emits a newline, the intervening space makes the opening div emit another newline, and trimming removes only the space. The two divs should produce two rows.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/cellText.ts
- size: function
- cause: collapsible whitespace treated as line content at block boundaries
- confidence: sure

## Placeholder exclusions hide unconverted wrapper metadata from warnings
- where: packages/diagram-formats/src/drawXml/cells.ts:62 (extrasOf)
- scenario: A wrapper with `placeholders="1" label="%tooltip%" tooltip="Details"` keeps the literal label token because tooltip substitution is excluded, then suppresses the dropped-property warning for the tooltip because the token occurs in the label.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/cells.ts
- size: function
- cause: metadata accounting uses token presence instead of substitution
- confidence: sure

## Generated page IDs take IDs explicitly assigned to later pages
- where: packages/diagram-formats/src/drawXml/read.ts:106 (readDrawXml)
- scenario: In a two-page mxfile, the first diagram omits its ID and the second declares id="page-1". The first gets page-1 and the explicitly identified second page is renamed. Reserve explicit IDs before generating IDs for unnamed pages, as the cell reader already does.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/read.ts
- size: function
- cause: page IDs are allocated without reserving later declarations
- confidence: sure

## Shapes directly in pools lose their membership without a warning
- where: packages/diagram-formats/src/drawXml/readPage.ts:75 (readRegion)
- scenario: A pool with lanes also contains a shape directly in its body. The shape's nearest region is the pool, so it is absent from every lane's member list, and the pool reader drops its relationship to the pool without a warning. The shape remains geometrically placed but loses its parent relationship.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: direct pool children are omitted from import loss reporting
- confidence: sure

## An explicitly disabled edge router is imported as orthogonal
- where: packages/diagram-formats/src/drawXml/readStyle.ts:139 (routerOf)
- scenario: An mxGraph edge retains edgeStyle=orthogonalEdgeStyle while setting noEdgeStyle=1 to disable that router. Import chooses orthogonal anyway because the vocabulary treats the override as inert.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/vocabulary.ts, packages/diagram-formats/src/drawXml/readStyle.ts
- size: function
- cause: router selection ignores its disable flag
- confidence: sure

## Overridden bare styles still control cell kind and default paint
- where: packages/diagram-formats/src/drawXml/style.ts:55 (hasStyleName)
- scenario: A cell styled swimlane;shape=ellipse; is classified as a swimlane and imported as a region even though shapeOf resolves the effective shape to ellipse. Likewise text;shape=ellipse; can be given the text cell's transparent paint on the basis of the bare name.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/style.ts
- size: function
- cause: style name test ignores explicit shape precedence
- confidence: sure

## Groups exported inside a region disappear on reimport
- where: packages/diagram-formats/src/drawXml/writePage.ts:61 (parentsOf)
- scenario: A container and a titled cluster both list the same two nodes. The exporter nests the cluster inside the container with both nodes as children. Import then discards the cluster and its title through keptGroups. Coverage marks the cluster fields as kept and export emits no warning on this path.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/coverage.ts, packages/diagram-formats/src/drawXml/readPage.ts, packages/diagram-formats/src/drawXml/writePage.ts
- size: design
- cause: writer and reader disagree on representable region and cluster membership
- confidence: sure

## Connector end-label export drops the resolved label color
- where: packages/diagram-formats/src/drawXml/writeXml.ts:44 (endLabelXml)
- scenario: An edge has a green label color and a source multiplicity label. The export sets fontColor on the edge but gives the separate label vertex no fontColor, so the multiplicity is rendered in the vertex's default color. The main label and end label should use the resolved shared label color.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/writeEdge.ts, packages/diagram-formats/src/drawXml/writeXml.ts
- size: function
- cause: label vertex style omits resolved edge label paint
- confidence: sure

## One styled end label loses its color even when it is the edge's only label
- where: packages/diagram-formats/src/drawXml/readPage.ts:164 (readEdge)
- scenario: An edge with no own label or fontColor has one red end-label vertex at relative x=-1. There is no central holder, so named stays undefined and the red label is drawn in the diagram default. The warning refers to a central label that does not exist.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: shared label color is only selected from the main label or edge
- confidence: sure

## Export returns XML its own reader rejects when there are no graph pages
- where: packages/diagram-formats/src/drawXml/write.ts:20 (writeDrawXml)
- scenario: Exporting a document containing only a sequence page drops that page with a warning and returns an empty mxfile as a successful export. Reopening the result throws "The file has no pages". The writer should produce a readable result or fail the export explicitly.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/write.ts
- size: function
- cause: writer and reader enforce different minimum page counts
- confidence: sure

## A greater-than sign in an HTML attribute leaks markup into a label
- where: packages/diagram-formats/src/drawXml/cellText.ts:34 (htmlText)
- scenario: A rich-text cell containing `<span title="A > B">Visible</span>` imports residual attribute text before Visible. The tag-stripping regex ends at the first greater-than sign, even inside quotes.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/cellText.ts
- size: function
- cause: HTML tag stripping ignores quoted attribute boundaries
- confidence: sure

## Swimlane header fill silently disappears when the body has its own color
- where: packages/diagram-formats/src/drawXml/readStyle.ts:100 (regionColorsOf)
- scenario: A swimlane with fillColor=#0055aa and swimlaneFillColor=#ffffff imports with a white header and body. The code chooses the body color, and both style keys are declared read, so there is no warning about losing the blue header.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readStyle.ts
- size: function
- cause: two separate fills collapse into one without reporting the discarded fill
- confidence: sure

## Empty HTML cells generate warnings about text they do not display
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:145 (styleAs)
- scenario: An HTML cell whose value is `<div><br></div>` and whose style has align=left imports with no text rows, yet it warns that side-aligned text was centered. The vocabulary selects the worded branch from the raw markup, while the text reader sees an empty label.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/vocabulary.ts, packages/diagram-formats/src/drawXml/cells.ts
- size: function
- cause: text presence checks markup instead of rendered label content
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

<!-- done: 13 findings, files read: 16 -->
