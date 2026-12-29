## Cluster reorder can pick an ineligible sibling instead of the cluster at the press
- where: packages/diagram/src/effect/clusterOrder.ts:97 (clusterSlotsAt)
- scenario: In rack, use the chain A → B → C → D, put A and C into one cluster and B into another, and give the two titles the same height. The split cluster spans B and the title bands overlap. A press in the overlap resolves to B's cluster because the split cluster is ineligible, but the reorder action picks the first matching grip in the returned slots. That is the split cluster, sorted first by A, so a drop is refused instead of moving B's cluster.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: resolved cluster id omitted from reorder slots
- confidence: likely

## A title editor can overwrite an external rename when the user leaves without editing
- where: packages/diagram/src/effect/clusterTitle.tsx:53 (ClusterTitleField)
- scenario: Open the title editor for a cluster named Draft, then replace the controlled document with one that names the same cluster Approved. The field retains Draft because its key is still the cluster id, while the completion callback now treats Approved as the original. Blurring without editing writes Draft back over Approved.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: edit buffer and comparison baseline use different versions
- confidence: sure

## Compact drops the only explicit label when it merges wires
- where: packages/diagram/src/effect/compact.ts:72 (compact)
- scenario: Connect two ordinary stages with two data wires on distinct ports. Label only the second wire “Mask”. Compact chooses the first data wire and reads the label only from that wire. The merged line loses “Mask”, although reversing the wire array displays it with no change to the connections.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: label selection tied to the representative used for styling
- confidence: sure

## Imported geometry accepts infinite coordinates and can break scene placement
- where: packages/diagram/src/effect/docShape.ts:47 (vec2)
- scenario: Import a chart pipeline file with a placed stage and an x coordinate written as the JSON number 1e400. The app's pipelineFromJson parses it as Infinity, readEffectDoc accepts it, and editorScene passes the resulting coordinate through as a pinned location. The import should reject the geometry at doc.places.<stage>.x. Infinity in a parameter bound is supported separately.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: geometry coordinates share an unrestricted numeric check with parameter bounds
- confidence: sure

## A wire id can collide with a generated cluster title and prevent the diagram from drawing
- where: packages/diagram/src/effect/draw.ts:148 (drawableWires)
- scenario: Give a labeled cluster the id filters and an otherwise valid wire the id filters/label. The pipeline checker sees distinct declared ids, and drawableWires keeps the wire id in compact or rack. The diagram creates both an edge and a cluster title at filters/label and throws on the duplicate. The conflicting wire id should fall back to a generated id.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/check.ts, packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: collision check covers declared ids only
- confidence: sure

## Files read

packages/diagram/src/effect/clusterHandlers.ts
packages/diagram/src/effect/clusterOrder.ts
packages/diagram/src/effect/clusterTitle.tsx
packages/diagram/src/effect/compact.ts
packages/diagram/src/effect/docShape.ts
packages/diagram/src/effect/draw.ts

<!-- done: 5 findings, files read: 6 -->
