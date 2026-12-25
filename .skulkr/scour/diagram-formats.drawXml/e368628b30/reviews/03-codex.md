## Indented HTML blocks create spurious blank rows
- where: packages/diagram-formats/src/drawXml/cellText.ts:35 (htmlText)
- scenario: An HTML label `<div>First</div> <div>Second</div>` imports with a blank row between First and Second. The separator space triggers the next opening block to insert an extra newline before trimming.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: block boundaries precede whitespace trimming
- confidence: sure

## Quoted greater-than signs in HTML attributes leak markup into labels
- where: packages/diagram-formats/src/drawXml/cellText.ts:39 (htmlText)
- scenario: An HTML label '<span title="1 > 0">Ready</span>' gains the visible prefix ' 0">'. Tag stripping terminates inside the quoted attribute.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: tag matching ignores quotation
- confidence: sure

## Wrapper tooltips can disappear without a loss warning
- where: packages/diagram-formats/src/drawXml/cells.ts:62 (extrasOf)
- scenario: A wrapper with placeholders enabled, label `%tooltip%`, and a tooltip attribute imports the literal token and omits the tooltip loss warning. The substitution routine expressly excludes tooltip.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: placeholder exemptions differ
- confidence: sure

## Swimlane header depth is silently discarded
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)
- scenario: A swimlane with a 75-pixel header uses that depth for pool recognition, then imports with the diagram's standard header depth and no warning. A read classification suppresses diagnostics for the lost geometry.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: classification reads treated as preservation
- confidence: sure

## Contrasting swimlane header fill is silently dropped
- where: packages/diagram-formats/src/drawXml/readStyle.ts:100 (regionColorsOf)
- scenario: A swimlane with a blue header fill and white body imports with a white fill throughout and no warning about losing the blue.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: body color replaces distinct header color
- confidence: sure

## Plain containers acquire a header on the wrong side without a warning
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)
- scenario: A titled standalone swimlane with horizontal=0 uses a left header. Its imported container gets the diagram's standard header and the style key is accepted silently. Only pool import consults horizontal when building data.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: swimlane orientation only retained for pools
- confidence: sure

## Explicit default-looking page names disappear on round trip
- where: packages/diagram-formats/src/drawXml/read.ts:120 (readDrawXml)
- scenario: An explicitly named first page `Page 1` loses its name in export followed by import. Reordering that page afterward changes its displayed fallback name.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/drawXml/writePage.ts
- size: design
- cause: generated and explicit names share a serialization
- confidence: sure

## A written group can disappear along with connectors attached to it
- where: packages/diagram-formats/src/drawXml/writePage.ts:57 (parentsOf)
- scenario: Export a cluster whose nodes all belong to one lane, with a connector from that cluster to a node. The writer nests the group in the lane and writes the connector to it. On reimport keptGroups drops the nested group and readEdge drops the connector along with it.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: design
- cause: writer emits nested groups the reader rejects
- confidence: sure

## Export uses the lane's fixed stroke width without diagnosing an imported custom width
- where: packages/diagram-formats/src/drawXml/readStyle.ts:100 (regionColorsOf)
- scenario: A draw.io lane with strokeWidth=4 imports with that value in colors and no loss warning. The diagram renders it at LANE_STROKE_WIDTH and subsequent export writes that fixed width.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/readPage.ts
- size: function
- cause: region paint rules ignore the lane role
- confidence: sure

## Header rows lose the header band without a coverage warning
- where: packages/diagram-formats/src/drawXml/coverage.ts:33 (DRAW_COVERAGE)
- scenario: Export a node with a header row and one body row. The header and body become lines in one cell, losing the header band, even though the coverage treats the row as kept.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/writeStyle.ts
- size: function
- cause: coverage tracks flattened text but overlooks header presentation
- confidence: sure

## Collapsed nodes can report a font loss for text that was never drawn
- where: packages/diagram-formats/src/drawXml/writeStyle.ts:63 (fontParts)
- scenario: Export a collapsed node with a regular header and a hidden bold body row. The writer emits just the header, but warns that differently styled visible rows were written in the first row's style.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: font scan includes hidden rows
- confidence: sure

## End labels drop the connector's resolved label color on export
- where: packages/diagram-formats/src/drawXml/writeEdge.ts:94 (writeEdge)
- scenario: Export a connector with a red label color and a source multiplicity. Its main label gets fontColor, while the multiplicity is a separate vertex with no fontColor and uses the draw app's default.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/writeXml.ts
- size: function
- cause: separate label cells omit resolved edge paint
- confidence: sure

## A connector with only an end label loses that label's color
- where: packages/diagram-formats/src/drawXml/readPage.ts:164 (readEdge)
- scenario: Import a connector with no middle label and a single source multiplicity with fontColor red. The color is discarded and the warning refers to a middle label that does not exist. The shared label color could preserve the only label's color.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: color selection ignores end-only labels
- confidence: sure

## The reader silently ignores a straight-route override
- where: packages/diagram-formats/src/drawXml/readStyle.ts:139 (routerOf)
- scenario: An edge with `edgeStyle=orthogonalEdgeStyle;noEdgeStyle=1` suppresses mxGraph's orthogonal routing but imports as orthogonal. The vocabulary treats the override as inert.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/vocabulary.ts
- size: line
- cause: router selection ignores the disable flag
- confidence: sure

## A group-shaped edge label loses its shape without a diagnostic
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:128 (LABEL_KEYS)
- scenario: An edge-label child with `shape=group` imports as an ordinary label and receives no shape diagnostic. The existing vocabulary coverage test records this exact style as lost without a word.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: shape declared read for labels but never consulted
- confidence: sure

## HTML comments can contribute text and breaks
- where: packages/diagram-formats/src/drawXml/cellText.ts:35 (htmlText)
- scenario: An HTML label `Ready<!-- <div>old</div> -->Now` should display `ReadyNow`. Block marking processes tags in the comment, and generic stripping leaves comment text visible.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: comments are not removed before block parsing
- confidence: sure

## Valid XML with an internal doctype subset is missed by detection
- where: packages/diagram-formats/src/drawXml/format.ts:7 (ROOT)
- scenario: A draw XML file prefixed by `<!DOCTYPE mxfile [<!ENTITY title "Test">]>` parses with readDrawXml but fails format detection because the doctype pattern stops at the first `>`.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: doctype scan stops inside the internal subset
- confidence: sure

## Absolute edge label coordinates are interpreted as relative coordinates
- where: packages/diagram-formats/src/drawXml/readStyle.ts:218 (labelPlacementOf)
- scenario: An edge label with non-relative geometry and x=20 gets clamped to the target endpoint. In mxGraph non-relative edge label geometry uses the edge's centered label placement and absolute offset, so x is not a fraction along the edge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: relative-coordinate conversion ignores geometry mode
- confidence: sure

## A literal text alignment override is lost on icons with an external label default
- where: packages/diagram-formats/src/drawXml/readStyle.ts:134 (verticalAlignOf)
- scenario: An actor with `verticalAlign=top;verticalLabelPosition=middle` explicitly places text at the top within the cell. The reader discards the top value because it matches the actor writer's default for a label below the cell, despite the different label position.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: default comparison ignores the paired label position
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

<!-- done: 19 findings, files read: 16 -->
