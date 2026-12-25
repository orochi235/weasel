## A greater-than sign inside an HTML attribute leaks markup into the label
- where: packages/diagram-formats/src/drawXml/cellText.ts:33 (htmlText)
- scenario: An HTML label containing `<span title="a > b">Hello</span>` imports as `b">Hello` because the stripping regex stops at the greater-than sign in the quoted title. Only Hello should appear.
- evidence: read
- severity: medium
- size: function
- cause: tag stripping ignores quoted attribute boundaries
- confidence: sure

## Undisplayed tooltip properties escape the dropped-property diagnostic
- where: packages/diagram-formats/src/drawXml/cells.ts:62 (extrasOf)
- scenario: A wrapper with placeholders enabled, label `%tooltip%`, and a tooltip attribute keeps the literal placeholder because filled explicitly excludes tooltip. The tooltip is lost silently because extrasOf counts the literal token as proof that the attribute was shown.
- evidence: read
- severity: low
- size: line
- cause: placeholder expansion and property accounting use different eligibility rules
- confidence: sure

## Collapsed nodes warn that visible typography was changed by hidden rows
- where: packages/diagram-formats/src/drawXml/writeStyle.ts:62 (fontParts)
- scenario: Export a collapsed node with a bold header and a hidden body row with tracking. The exporter writes only the header in its original font but also warns that rows were restyled and tracking was lost. Font diagnostics should only consider rows written to the cell.
- evidence: read
- severity: low
- size: line
- cause: font diagnostics bypass the visible-row selection
- confidence: sure

## The writer can return a file its own reader always rejects
- where: packages/diagram-formats/src/drawXml/write.ts:13 (writeDrawXml)
- scenario: Call the writer directly on a document containing only a chart page. Filtering leaves zero graph pages, and export returns a purported XML file with an empty mxfile that readDrawXml rejects. The writer should fail explicitly when there is no exportable page.
- evidence: read
- severity: medium
- size: line
- cause: no guard after filtering page kinds
- confidence: sure

## Child edge labels export without the edge label color
- where: packages/diagram-formats/src/drawXml/writeXml.ts:44 (endLabelXml)
- scenario: Export an edge with a red label color, a central label, and a multiplicity at either end. The central label gets fontColor on the edge cell while the independent child label cells use their own default font color, losing the selected color in a draw app.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/writeEdge.ts, packages/diagram-formats/src/drawXml/writeStyle.ts
- size: function
- cause: color is serialized only on the parent edge cell
- confidence: likely

## End-only connectors drop the color on their label cells
- where: packages/diagram-formats/src/drawXml/readPage.ts:164 (readEdge)
- scenario: Import an edge with no center label and two multiplicity cells that both set the same red fontColor. The importer ignores that color and can warn that the labels will take the color of a nonexistent middle label. One shared red color can represent both labels.
- evidence: read
- severity: medium
- size: function
- cause: the shared label color can only come from the middle label or edge style
- confidence: sure

## Explicit routing disable is ignored on import
- where: packages/diagram-formats/src/drawXml/readStyle.ts:139 (routerOf)
- scenario: Import a connector with edgeStyle=orthogonalEdgeStyle and noEdgeStyle=1, such as one retaining its old routing style after routing is disabled. The importer runs the orthogonal router even though the source disables that style.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/vocabulary.ts
- size: line
- cause: noEdgeStyle classified as inert
- confidence: sure

## Container header size changes without a diagnostic
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)
- scenario: Import a standalone swimlane with startSize=0 and a differently colored body, or a container with a deliberately deep startSize=60 header. The reader accepts startSize as read but uses it only for pool detection, while the diagram draws its own header depth. The changed header should be reported when the value cannot be preserved.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: a classification input is treated as a preserved visual setting
- confidence: sure

## Non-relative connector label coordinates are treated as relative
- where: packages/diagram-formats/src/drawXml/readStyle.ts:213 (labelPlacementOf)
- scenario: Import a connector whose geometry is non-relative and whose label has an mxPoint offset of x=20 and y=10. mxGraph uses a non-relative label offset in page axes from the terminal midpoint. This code applies the offset from the route's length midpoint and interprets x and y as a relative fraction and normal distance if present. A bent edge makes those anchors differ.
- evidence: read
- severity: low
- size: function
- cause: label placement ignores the geometry mode
- confidence: likely

## DOCTYPE internal subsets defeat format detection
- where: packages/diagram-formats/src/drawXml/format.ts:7 (ROOT)
- scenario: A well-formed mxfile beginning with `<!DOCTYPE mxfile [<!ELEMENT mxfile ANY>]>` can be parsed by the XML reader, but detection stops the doctype match at the element declaration's closing angle bracket and rejects the file. Automatic format selection should recognize its mxfile root.
- evidence: read
- severity: low
- size: function
- cause: doctype detection stops at the first closing angle bracket
- confidence: sure

## An element named parsererror can make well-formed XML fail to import
- where: packages/diagram-formats/src/drawXml/read.ts:13 (parseXml)
- scenario: An mxfile with an ordinary unnamespaced metadata element named parsererror alongside a valid diagram is rejected as malformed because the reader searches every descendant by tag name. A regular metadata element should not stand in for the parser's error result.
- evidence: read
- severity: low
- size: function
- cause: parser diagnostic is recognized by descendant name alone
- confidence: sure

## A bare BPMN task marker disappears without a warning
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:91 (VERTEX_KEYS)
- scenario: Import a recognized subprocess with isLoopSub=1 and taskMarker=loop. The shape remains a subprocess, but its additional loop marker disappears. The vocabulary suppresses diagnostics for all taskMarker values, even though the writer always emits abstract and cannot render the loop detail.
- evidence: read
- severity: low
- size: line
- cause: visible task marker variants are classified as inert
- confidence: likely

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
<!-- done: 11 findings, files read: 16 -->
