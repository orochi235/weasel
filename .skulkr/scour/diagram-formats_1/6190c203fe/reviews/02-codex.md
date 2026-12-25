## Top-level embed wrappers can share an ID with an existing graph node
- where: packages/diagram-formats/src/embeds.ts:54 (embedSpecs)
- scenario: Open a graph document with a plot embed named `sales` and a graph node named `sales/group`. Both supplied IDs are distinct, but import emits a wrapper named `sales/group` as well. The wrapper and node cannot occupy separate scene entries, and the plot's parent reference is ambiguous.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/toScene.ts
- size: function
- cause: generated wrapper ID is never reserved against document IDs
- confidence: sure

## Export records an unresolved theme instead of the theme used to read colors
- where: packages/diagram-formats/src/fromScene.ts:189 (recordedTheme)
- scenario: Export a chart whose saved theme ID comes from a build that no longer ships that theme. With a paper fallback, the chart displays paper colors and the exporter omits those colors as defaults. It records the unresolved ID, so the DOT writer resolves it against its own night fallback and emits night colors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: theme recording uses the raw document value after resolution fell back
- confidence: sure

## Label cleanup removes comparisons between angle brackets
- where: packages/diagram-formats/src/graphRead.ts:33 (markupLines)
- scenario: Import the Mermaid node `a["2 < 3 and 5 > 4"]`. The tag stripping pattern removes the comparison text between angle brackets and leaves `2  4`. The quoted label should retain the comparison.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the tag pattern accepts any text between angle brackets
- confidence: sure

## Graph writers can nest a pool that the diagram draws at the top level
- where: packages/diagram-formats/src/graphWrite.ts:150 (clusterTree)
- scenario: Export data with a container whose members include a pool ID. This shape of data is produced in the diagram editing model and exercised in `packages/diagram/src/applyEdit.test.ts`. The diagram's container resolver leaves the pool at top level, but DOT and Mermaid nest it under the container. Opening the exported graph then gives it a different hierarchy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: export reconstructs region membership without the diagram's admissibility rules
- confidence: sure

## Graph export silently drops theme role colors for header bands
- where: packages/diagram-formats/src/graphWrite.ts:92 (OwnStyles.node)
- scenario: Export a node with a header row and a role whose header band or heading text differs from the default. The role-derived header fields are deleted before the loss reporter sees them, so DOT can drop those colors without warning even though the equivalent explicit colors are reported.
- evidence: read
- severity: low
- fix:
- size: line
- cause: role-derived header fields are discarded before coverage is checked
- confidence: sure

## An empty container ID makes the graph writer lose the root cluster tree
- where: packages/diagram-formats/src/graphWrite.ts:167 (clusterTree)
- scenario: Read a JSON graph with a container whose ID is the empty string and a top-level node called `task`. The JSON reader accepts string IDs including the empty string. In DOT or Mermaid export the root container becomes its own child because the writer substitutes the empty string for a missing parent. The root is never emitted, and the same fallback puts `task` inside the unreachable container.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing parent sentinel collides with a valid container ID
- confidence: sure

## Format capability checks accept a format with no writer
- where: packages/diagram-formats/src/document.ts:159 (formatFits)
- scenario: A host registers a read-only graph codec in its custom format list, as the optional `write` property allows. Calling `formatFits` for a graph document returns true even though the codec has no export operation. The check advertised for writing should return false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: write capability is inferred from page kinds alone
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
