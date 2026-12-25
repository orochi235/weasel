## An embed's generated wrapper can reuse a graph node's ID
- where: packages/diagram-formats/src/embeds.ts:53 (embedSpecs)
- scenario: Import a graph page with a shape named `sales/group` and a page-level plot embed named `sales`. The wrapper and the shape both get ID `sales/group`, so the scene cannot represent the two nodes and their intended parenting. Both source IDs are distinct and should survive import.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated wrapper ID is never reserved against content IDs
- confidence: sure

## Export-page lookup throws for a deleted node
- where: packages/diagram-formats/src/exportPage.ts:17 (exportPageOf)
- scenario: Retain a node's typed ID across deletion and ask which page it exports to. The ancestry walk falls through, then documentBoundsOf dereferences the missing node's ID. The deleted node belongs to no export page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: root lookup is passed through without checking for a missing node
- confidence: sure

## Mermaid labels lose text between literal comparison signs
- where: packages/diagram-formats/src/graphRead.ts:33 (markupLines)
- scenario: Import a Mermaid sequence message `Alice->>Bob: Check if x < 5 and y > 9`. The generic tag regex removes `< 5 and y >`, corrupting the message even though that span is plain text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: angle-delimited text is treated as a tag without checking tag syntax
- confidence: sure

## Generated graph edge IDs can duplicate lane IDs
- where: packages/diagram-formats/src/graphRead.ts:126 (graphPage)
- scenario: Read a Mermaid state diagram with a concurrent composite named `S` and a transition from `S` to a state named `region-1`. The first concurrent lane is minted as `S-region-1` and the unnamed transition also gets `S-region-1`. Scene import needs distinct IDs for these two objects.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ID reservation includes containers but omits their lanes
- confidence: sure

## Reusing an edge object bypasses ID deduplication
- where: packages/diagram-formats/src/graphRead.ts:106 (withEdgeIds)
- scenario: Assemble a graph with `edges: [...baseEdges, ...highlightedEdges]` where both arrays refer to the same edge object with an explicit ID. Both occurrences preserve the ID, although the helper promises an ID unique to each occurrence.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership of a reserved ID is tracked by object identity instead of occurrence
- confidence: sure

## An empty-string cluster ID makes every root cluster disappear from export
- where: packages/diagram-formats/src/graphWrite.ts:167 (clusterTree)
- scenario: Write a typed graph page with an unnamed cluster whose ID is the empty string and one member node. Looking up a missing parent as the empty string makes that cluster its own child. No cluster is added to the root list, and unrelated top-level nodes are put in the missing cluster as well.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a valid string ID doubles as the missing-parent sentinel
- confidence: sure

## Scene export can record a different theme from the one it used to read colors
- where: packages/diagram-formats/src/fromScene.ts:188 (recordedTheme)
- scenario: Export a scene whose saved theme ID is missing in the current build and supply the paper theme as the fallback. Color extraction compares against paper and omits matching colors, but the document retains the unavailable ID. A default writer or importer resolves that ID to night and draws those same items with different colors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the raw theme value takes precedence over the resolved theme used for color extraction
- confidence: sure

## Files read

packages/diagram-formats/src/colorCheck.ts
packages/diagram-formats/src/document.ts
packages/diagram-formats/src/embeds.ts
packages/diagram-formats/src/exportPage.ts
packages/diagram-formats/src/formats.ts
packages/diagram-formats/src/fromScene.ts
packages/diagram-formats/src/graphPageMeta.ts
packages/diagram-formats/src/graphRead.ts
packages/diagram-formats/src/graphWrite.ts

<!-- done: 7 findings, files read: 9 -->
