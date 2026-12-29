## An overlapping split cluster can be picked up by the reorder action
- where: packages/diagram/src/effect/clusterOrder.ts:97 (clusterSlotsAt)
- scenario: In rack, group a and d of a straight chain into one cluster and b and c into another. The split cluster's box and top grip span the whole b–c cluster's grip. Press the title over b–c. The contiguity filter selects b–c, but the returned slots also give a grip to the earlier, split cluster. Reorder's pickAt finds that earlier grip first and carries the split cluster, whose drops are all refused. The press should carry b–c.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selected cluster id omitted from slots
- confidence: sure

## An untouched cluster title field can overwrite a newer name
- where: packages/diagram/src/effect/clusterTitle.tsx:44 (useClusterTitle)
- scenario: Open the nodeGraph title field for a cluster named Draft. While it is open, replace the controlled doc with one that names the same cluster Final. The field keeps Draft in its state because its key and target are unchanged, but the blur or Enter handler now compares Draft to Final. Leaving the field without typing reports a rename back to Draft. The untouched field should preserve Final.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: field draft and rename baseline belong to different document revisions
- confidence: sure

## A wire id can collide with a generated cluster label and prevent drawing
- where: packages/diagram/src/effect/draw.ts:148 (drawableWires)
- scenario: Pass a pipeline with a labeled cluster whose id is filters and a valid wire whose explicit id is filters/label to the compact look. drawableWires preserves that id because it differs from every stage and cluster id and has neither reserved prefix. diagramScene makes both the cluster label and the edge with id filters/label and throws. The wire needs a collision-free scene id so the pipeline draws. The same failure occurs under nodeGraph in the editor with a wire named filters/title.
- evidence: read
- severity: medium
- fix: packages/diagram/src/fromData.ts, packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: explicit wire ids checked against primary ids only
- confidence: sure

## Files read

packages/diagram/src/effect/clusterHandlers.ts
packages/diagram/src/effect/clusterOrder.ts
packages/diagram/src/effect/clusterTitle.tsx
packages/diagram/src/effect/compact.ts
packages/diagram/src/effect/docShape.ts
packages/diagram/src/effect/draw.ts

<!-- done: 3 findings, files read: 6 -->
