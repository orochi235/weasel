## A journey can import an unnamed section that its exporter silently merges
- where: packages/diagram-formats/src/mermaid/journey/write.ts:53 (writeMermaidJourney)
- scenario: Import a journey containing `section Planning`, `Plan: 4`, a bare `section`, then `Ship: 5`. The reader creates two sections. Export warns and writes both tasks under Planning, although the reader already accepts the bare section marker that preserves the boundary.
- evidence: read
- severity: medium
- size: line
- cause: writer assumes unnamed sections can only occur first
- confidence: sure

## Mind map export drops reachable shapes when a cycle claims an incoming edge first
- where: packages/diagram-formats/src/mermaid/mindmap/write.ts:29 (writeMindmap)
- scenario: With connectors ordered B → A, A → B, Root → A, B claims A first. Export emits Root alone and reports that A and B are outside its tree. Retaining Root → A and A → B would preserve every shape and require dropping only the cycle edge.
- evidence: read
- severity: medium
- size: function
- cause: parent edges selected before traversal from the root
- confidence: sure

## A card listed in two kanban columns loses a placement silently
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:47 (KanbanWriter constructor)
- scenario: Two lanes list the same card ID. Only the first column gets the card, and the final check for unwritten cards passes. The export should warn about the discarded placement, as it does for other unrepresentable board contents.
- evidence: read
- severity: low
- size: line
- cause: duplicate memberships skipped without a warning
- confidence: sure

## An empty front matter title overrides the accessible page name
- where: packages/diagram-formats/src/mermaid/pie/read.ts:46 (readMermaidPie)
- scenario: An empty YAML `title: ""` and `accTitle: Regional sales` give the chart an empty page name even though readPageName selects Regional sales. Journey, packet and quadrant repeat the same override, while radar and sankey preserve the accessible name.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/journey/read.ts, packages/diagram-formats/src/mermaid/packet/read.ts, packages/diagram-formats/src/mermaid/quadrant/read.ts
- size: line
- cause: empty title resurrected after resolving the page name
- confidence: sure

## Quadrant export drops a high axis label that its parser can represent
- where: packages/diagram-formats/src/mermaid/quadrant/write.ts:17 (axisLine)
- scenario: Import `x-axis "" --> Expensive`. axisOf stores the high label and omits the empty low label. Export drops the axis statement entirely, despite being able to emit the original syntax and recover the same axis.
- evidence: read
- severity: medium
- size: line
- cause: writer requires a low label while parser makes each label optional
- confidence: sure

## Repeated radar axis IDs cause keyed curves to reuse a value silently
- where: packages/diagram-formats/src/mermaid/radar/parse.ts:88 (resolve)
- scenario: `axis cost["Fixed"], cost["Variable"]` followed by `curve budget{cost: 4}` imports as a two-axis curve with values [4, 4]. The input supplies one keyed value for an ambiguous identifier. Reject the duplicate axis declaration with its line, consistent with rejecting duplicate value keys.
- evidence: read
- severity: medium
- size: function
- cause: keyed lookup assumes unique axis IDs
- confidence: sure

## Requirement fields named accTitle or accDescr disappear into accessibility metadata
- where: packages/diagram-formats/src/mermaid/requirement/parse.ts:34 (parseRequirementDiagram)
- scenario: A requirement with a field row labeled accTitle and valued Checkout exports an `accTitle: Checkout` line inside its block. On import statementsOf removes that line and uses it to name the whole page. The requirement loses the field and the page acquires an unrelated name.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/lines.ts, packages/diagram-formats/src/mermaid/requirement/write.ts
- size: function
- cause: accessibility preprocessing ignores block scope
- confidence: sure

## Sankey import breaks quoted CSV fields across physical lines
- where: packages/diagram-formats/src/mermaid/sankey/read.ts:45 (readMermaidSankey)
- scenario: A pasted CSV row with the source name `"North\nAmerica"`, target Retail and value 3 fails with an unclosed quoted field at the first physical line. A quoted newline belongs to the same CSV field.
- evidence: read
- severity: medium
- size: function
- cause: CSV parsed as independently trimmed physical lines
- confidence: sure

## Requirement export mistakes a sole angle-bracket label for a block kind
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:49 (nameRow)
- scenario: A graph node with ID `approval` and one label `<<Approved>>` exports as a requirement named approval. The visible label is interpreted as a block kind even though Approved is outside the recognized kinds. The node should retain its sole label as its name.
- evidence: read
- severity: low
- size: function
- cause: block-kind detection accepts any bracketed word
- confidence: sure

## A Sankey source beginning with accTitle can swallow a CSV link
- where: packages/diagram-formats/src/mermaid/sankey/read.ts:42 (readMermaidSankey)
- scenario: An unquoted CSV row `accTitle: Intake,Retail,3` is a link from accTitle: Intake to Retail. Preprocessing consumes the entire row as accessibility metadata. The imported chart is empty and the page name becomes Intake,Retail,3.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/lines.ts
- size: function
- cause: accessibility syntax takes precedence over complete CSV rows
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/journey/read.ts
packages/diagram-formats/src/mermaid/journey/write.ts
packages/diagram-formats/src/mermaid/kanban/coverage.ts
packages/diagram-formats/src/mermaid/kanban/parse.ts
packages/diagram-formats/src/mermaid/kanban/read.ts
packages/diagram-formats/src/mermaid/kanban/write.ts
packages/diagram-formats/src/mermaid/mindmap/coverage.ts
packages/diagram-formats/src/mermaid/mindmap/parse.ts
packages/diagram-formats/src/mermaid/mindmap/read.ts
packages/diagram-formats/src/mermaid/mindmap/write.ts
packages/diagram-formats/src/mermaid/packet/read.ts
packages/diagram-formats/src/mermaid/packet/write.ts
packages/diagram-formats/src/mermaid/pie/read.ts
packages/diagram-formats/src/mermaid/pie/write.ts
packages/diagram-formats/src/mermaid/plotCoverage.ts
packages/diagram-formats/src/mermaid/plots.fixture.ts
packages/diagram-formats/src/mermaid/quadrant/parse.ts
packages/diagram-formats/src/mermaid/quadrant/read.ts
packages/diagram-formats/src/mermaid/quadrant/write.ts
packages/diagram-formats/src/mermaid/radar/parse.ts
packages/diagram-formats/src/mermaid/radar/read.ts
packages/diagram-formats/src/mermaid/radar/write.ts
packages/diagram-formats/src/mermaid/requirement/coverage.ts
packages/diagram-formats/src/mermaid/requirement/parse.ts
packages/diagram-formats/src/mermaid/requirement/read.ts
packages/diagram-formats/src/mermaid/requirement/write.ts
packages/diagram-formats/src/mermaid/sankey/read.ts

<!-- done: 10 findings, files read: 27 -->
