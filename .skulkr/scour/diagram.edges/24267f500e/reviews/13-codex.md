## A new middle label ignores the connector's theme role
- where: packages/diagram/src/edgeLabel.ts:133 (beginEditing)
- scenario: Give a connector a theme role with its own label color, then double-click the unlabeled connector to create its middle label. The new label uses the base theme color. A label supplied with the same connector in the diagram data uses the role color.
- evidence: read
- severity: medium
- size: line
- cause: Role omitted from the style lookup
- confidence: sure

## A later pinned body defeats coincidence separation
- where: packages/diagram/src/forceTerms.ts:204 (separate)
- scenario: Seed an unpinned node and a pinned node at the same center, with the unpinned node first. In a charge-only relaxation with zero gravity, zero padding, and point bounds, both stay stacked: the first body is skipped as the first occurrence and the second is skipped as pinned. Reversing the graph order separates the same pair.
- evidence: read
- severity: low
- size: function
- cause: Coincidence tracking does not reserve pinned positions before nudging
- confidence: sure

## Reentrant measurement can miss an unlock
- where: packages/diagram/src/faceRemeasure.ts:90 (installFaceRemeasure)
- scenario: A mounted scene has a locked body when a font lands. A scene subscriber unlocks the body during notification of the remeasure batch, which also resized another body. The locked body was skipped, but the installer's prior held set is empty during the notification and its new held set is collected after the unlock. The body keeps its fallback dimensions until another face change.
- evidence: read
- severity: low
- size: function
- cause: Skipped locks are reconstructed after measurement publishes scene edits
- confidence: likely

## Force relaxation lets neighbors overlap a minimum-width cluster
- where: packages/diagram/src/forceClusters.ts:97 (boxOf)
- scenario: Give a cluster with a single narrow member a minimum width of 400 and place an unrelated node 120 units from its center. With charge and gravity disabled, the separation pass sees clearance from the narrow member and inset and leaves the unrelated node inside the actual 400-unit cluster box. The same undersized box is used for separation from other clusters.
- evidence: read
- severity: medium
- size: function
- cause: Cluster collision bounds omit the minimum-width expansion used to draw the cluster
- confidence: sure

## Container-only editing leaves the documented default keyboard shortcuts disabled
- where: packages/diagram/src/diagramViewProps.ts:195 (DiagramViewProps.enableKeybindings)
- scenario: Mount a DiagramView with onEditContainer as its only edit callback and omit enableKeybindings. Container editing is available, but held Space does not pan. The prop promises to enable shortcuts when any edit callback is set, while DiagramView's edits condition omits onEditContainer.
- evidence: read
- severity: low
- fix: packages/diagram/src/DiagramView.tsx
- size: line
- cause: Incomplete edit callback check
- confidence: sure

## An explicit pose descriptor can lose to the edge's recorded frame
- where: packages/diagram/src/edgeEndLayer.ts:82 (createEdgeEnds)
- scenario: Build an edge path with a custom frame, then supply createEdgeEnds a poseDescriptor whose box differs from that frame. The returned endpoints still use the recorded frame even though the endpoint options promise precedence. Passing the equivalent frame explicitly does override the recorded frame.
- evidence: read
- severity: low
- size: function
- cause: Shallow merge leaves a recorded frame ahead of the supplied descriptor in frameFor
- confidence: sure

## Files read

packages/diagram/src/diagramTypes/doc.ts
packages/diagram/src/diagramTypes/edge.ts
packages/diagram/src/diagramTypes/index.ts
packages/diagram/src/diagramTypes/types.ts
packages/diagram/src/diagramViewProps.ts
packages/diagram/src/edge.ts
packages/diagram/src/edgeEndLayer.ts
packages/diagram/src/edgeId.ts
packages/diagram/src/edgeLabel.ts
packages/diagram/src/edgeStroke.ts
packages/diagram/src/edgeTrait.ts
packages/diagram/src/editSummary.ts
packages/diagram/src/effect-audio.entry.ts
packages/diagram/src/effect.entry.ts
packages/diagram/src/entryMemo.ts
packages/diagram/src/faceCapCenter.ts
packages/diagram/src/faceMeasure.ts
packages/diagram/src/faceRemeasure.ts
packages/diagram/src/firstSight.ts
packages/diagram/src/fitContainers.ts
packages/diagram/src/footprint.ts
packages/diagram/src/force.bench.ts
packages/diagram/src/force.ts
packages/diagram/src/force3.ts
packages/diagram/src/forceClusters.ts
packages/diagram/src/forceTerms.ts

<!-- done: 6 findings, files read: 26 -->
