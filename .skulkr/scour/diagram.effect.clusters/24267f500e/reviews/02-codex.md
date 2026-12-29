## A cluster title press can pick a different cluster
- where: packages/diagram/src/effect/clusterOrder.ts:96 (clusterSlotsAt)
- scenario: In the lanes look, a cluster spanning two widely separated chain stages can overlap the title band of a sibling between them. Press where the bands overlap and the earlier sibling is split on the chain. The initial hit test excludes that sibling and chooses the contiguous cluster, but the returned slots give the split sibling a grip. The reorder action picks the first matching grip and takes the split sibling, whose drop the editor then rejects. The press should pick the eligible cluster chosen by the initial hit test.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterOrder.ts
- size: line
- cause: the selected cluster is omitted from the slot result's picked field
- confidence: sure

## A pending rename can restore a stale title without any typing
- where: packages/diagram/src/effect/clusterTitle.tsx:43 (useClusterTitle)
- scenario: Open the rename field for a cluster called Draft, then update the controlled EffectEditor doc with a title of Review for the same cluster while the field is open. In nodeGraph the overlay target and field key stay the same, so the field keeps Draft in its local state. Blur without typing and the new callback compares Draft against Review and writes Draft back into the latest doc. Leaving an untouched rename field should preserve Review.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterTitle.tsx
- size: function
- cause: completion compares a mount-time draft against a render-time baseline
- confidence: sure

## A wire ID matching a generated cluster title crashes the drawing
- where: packages/diagram/src/effect/draw.ts:146 (drawableWires)
- scenario: Draw the compact or nodeGraph look with a labeled cluster named mix and a wire with explicit ID mix/label. The collision check reserves mix but accepts mix/label, which is also the generated title node ID. diagramScene throws on the duplicate spec ID. The wire should receive a distinct fallback ID as it does for other scene ID conflicts.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/draw.ts
- size: function
- cause: collision filtering checks declared IDs and omits generated children
- confidence: sure

## Decision wires sharing a destination contradict the compact look's documented line count
- where: packages/diagram/src/effect/compact.ts:54 (lines)
- scenario: A decision has yes and no outputs feeding the same next stage. The README promises a single compact line for a pair of stages however many wires join them, but lines keys by decision output and emits two edges. The separate edges support run highlighting, so the README should describe that exception.
- evidence: read
- severity: low
- fix: packages/diagram/README.md
- size: line
- cause: the documented grouping rule omits decision exits
- confidence: sure

## Moving a cluster leaves its wire label reset point behind
- where: packages/diagram/src/effect/clusterHandlers.ts:46 (dragEdit)
- scenario: Give an internal wire on a bent route an authored world-space near point at its middle bend, then drag the label. Drag the enclosing cluster far along the route's axis and run Reset label. The cluster move translates the waypoints but leaves the point in labels[wire].draggedFrom.at.near at its old world position. Reset projects that old point onto the translated route and can put the label at an endpoint. The reset point should move with the wire so Reset restores its original bend.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: cluster translation updates only the active label placement
- confidence: sure

## Imported pipelines with duplicate page IDs fail after the reader accepts them
- where: packages/diagram/src/effect/docShape.ts:116 (readEffectDoc)
- scenario: Copy a page entry in a saved pipeline to make another page, keeping its id and changing its name and dimensions. Open that file in WeaselChart. readEffectDoc checks the fields individually and accepts both pages, so Open installs the doc. Rendering calls layoutPages, which throws on the duplicate id. The reader should reject the file before Open replaces the current document.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/docShape.ts
- size: function
- cause: page ID uniqueness is checked only during layout
- confidence: sure

## Files read

packages/diagram/src/effect/clusterHandlers.ts
packages/diagram/src/effect/clusterOrder.ts
packages/diagram/src/effect/clusterTitle.tsx
packages/diagram/src/effect/compact.ts
packages/diagram/src/effect/docShape.ts
packages/diagram/src/effect/draw.ts

<!-- done: 6 findings, files read: 6 -->

