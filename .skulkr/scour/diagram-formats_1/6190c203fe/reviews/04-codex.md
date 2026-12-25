## An explicit flowchart page loses its notation override on a scene round trip
- where: packages/diagram-formats/src/fromScene.ts:176 (documentFromScene)
- scenario: A graph page explicitly marked flowchart in a scene whose diagram type is class exports without notation. Reopening it alongside class pages loses the explicit override, so a subsequent export from a class scene can treat it as a class diagram. The explicit page setting should survive like other page notations.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default elision conflates an explicit page override with inheritance
- confidence: sure

## Angle-bracket comparisons disappear from Mermaid labels
- where: packages/diagram-formats/src/graphRead.ts:33 (markupLines)
- scenario: Import a Mermaid flowchart with a quoted label "0 < x > 10". The shared text reader treats "< x >" as markup and produces "0  10". The comparison should remain in the label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tag removal accepts arbitrary content between angle brackets
- confidence: sure

## An embed's generated group can collide with an existing graph item
- where: packages/diagram-formats/src/embeds.ts:53 (embedSpecs)
- scenario: Draw a graph with node id "sales/group" and a page-level plot embed id "sales". Both source ids are unique, but the resulting specs contain two items with id "sales/group" and the plot points to that ambiguous parent. The synthetic group needs its own unused scene id.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/toScene.ts
- size: function
- cause: generated group ids are assigned without reserving existing ids
- confidence: sure

## State diagram transitions can receive an id already used by a lane
- where: packages/diagram-formats/src/graphRead.ts:126 (graphPage)
- scenario: Import a Mermaid state diagram with a concurrent composite S (two regions separated by --) and a transition S-region --> 1. The first lane gets S-region-1, and the transition gets that same id from its endpoints because graphPage reserves only nodes and containers. Both items need distinct ids to draw into one scene.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lane ids are omitted from the edge allocator's reserved set
- confidence: sure

## Color normalization drops an explicitly opaque alpha from padded hex
- where: packages/diagram-formats/src/graphWrite.ts:269 (hexColor)
- scenario: Export a CSS color string " #ff0000ff " supplied in a node's colors. Paint accepts it with whitespace, but hexColor tests the untrimmed prefix and takes the functional-color branch, which outputs #ff0000. The equivalent unpadded spelling retains the explicit alpha.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the hex branch tests the prefix before trimming
- confidence: sure

## A page-less scene's synthetic sheet clips rotated content
- where: packages/diagram-formats/src/fromScene.ts:44 (contentPage)
- scenario: Export a page-less scene with a wide, shallow group rotated 90 degrees and diagram nodes at its two ends. The nodes' world positions are spread vertically, but the synthetic sheet still uses the group's unrotated width and height, leaving those exported nodes outside the sheet.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pose dimensions are used in place of transformed bounds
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

<!-- done: 6 findings, files read: 9 -->
