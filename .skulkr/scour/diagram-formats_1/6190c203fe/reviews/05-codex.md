## A graph with an empty quoted box ID loses its root boxes during export
- where: packages/diagram-formats/src/graphWrite.ts:167 (clusterTree)
- scenario: Export a graph page with a container whose ID is the empty string and a node outside all containers. The lookup substitutes the empty string for an absent parent, so the node enters that container and the container enters its own children. No root leads to either, so both disappear from the graph output. Unparented items should remain at the top level.
- evidence: read
- severity: low
- size: line
- cause: valid ID used as a missing-parent sentinel
- confidence: sure

## Graph readers can give a page and one of its items the same ID
- where: packages/diagram-formats/src/graphRead.ts:125 (graphPage)
- scenario: Read DOT containing a node named "page-1". The node keeps its ID and its page receives the same ID, violating the document's shared namespace. The page should receive a free ID.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded page ID outside item ID allocation
- confidence: sure

## A generated embed group can collide with an existing diagram item
- where: packages/diagram-formats/src/embeds.ts:53 (embedSpecs)
- scenario: Open a Diagram JSON graph with a page-level plot embed named "sales" and a shape named "sales/group". Those are distinct document IDs and pass validation. The embed creates a second scene spec named "sales/group", and addDocumentScene throws on the collision. The wrapper needs an ID free among the scene specs.
- evidence: read
- severity: medium
- size: design
- cause: unreserved ID derived for a synthetic group
- confidence: sure

## Export discards a page's explicit flowchart override
- where: packages/diagram-formats/src/fromScene.ts:176 (documentFromScene)
- scenario: Give a scene page an explicit flowchart notation in its graph metadata, with the scene set to the class diagram type. Export uses the explicit override to select flowchart but then omits it from the graph page. Import the result and later set the scene to class again. The page now exports with class notation because the exported document lost the override that previously kept it a flowchart.
- evidence: read
- severity: medium
- size: line
- cause: treating an explicit per-page override as an implicit default
- confidence: sure

## A page synthesized for an unpaged scene can share an ID with its content
- where: packages/diagram-formats/src/fromScene.ts:49 (contentPage)
- scenario: Create an unpaged diagram with a shape whose ID is "page-1". Export to Diagram JSON. The synthesized page gets that same ID and the JSON reader rejects the resulting document for duplicate IDs. The generated page ID should be free among the exported items.
- evidence: read
- severity: medium
- size: function
- cause: fixed fallback page ID
- confidence: sure

## DOT and Mermaid can export dashed outlines for solid regions
- where: packages/diagram-formats/src/graphWrite.ts:148 (clusterTree)
- scenario: Export a container or pool with a nonempty dash in its colors, such as a region using a theme role whose normal shape outline is dashed. The scene's region outline is always solid, but the graph writer emits the dash from dataRegionStyle. Lanes have the same discrepancy and can also be exported at the style's stroke width even though their scene width is fixed at one.
- evidence: read
- severity: medium
- size: function
- cause: export skips the region outline rules used to build the scene
- confidence: sure

## Graph export nests pools that the diagram draws at the top level
- where: packages/diagram-formats/src/graphWrite.ts:150 (clusterTree)
- scenario: Load a graph whose container's member list still names a pool after a region changes kind. DataContainer documents that a pool in this list is ignored, and resolveContainers draws the pool independently. DOT and Mermaid instead put the pool and all of its lanes inside the container. Export should honor the same membership decisions as the scene.
- evidence: read
- severity: medium
- size: function
- cause: exporter claims members without checking their allowed kinds
- confidence: sure

## Rotating an embedded chart is lost across Diagram JSON export and import
- where: packages/diagram-formats/src/embeds.ts:22 (embedOf)
- scenario: Rotate a group that holds a plot embed, then export and reopen the scene as Diagram JSON. The embed records the composed position and size but drops the composed rotation, so the reopened chart draws upright. Its orientation should survive the scene round trip.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/embeds.ts, packages/diagram-formats/src/document.ts, packages/diagram-formats/src/jsonFields.ts, packages/diagram-formats/src/jsonPageData.ts
- size: design
- cause: embed representation discards the world transform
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

<!-- done: 8 findings, files read: 9 -->
