## Off-page maintenance can delete an unrelated diagram node
- where: packages/diagram/src/offPage/install.ts:79 (tagOps)
- scenario: A data diagram has a connector with id `wire` and an ordinary node with id `wire/offpage-from`. Edit the connector while both endpoints are on the same page. The pass deletes the ordinary node because it treats the generated id as proof of tag ownership. In the split case the same lookup can overwrite the ordinary node's data or throw when its data is null. Only the connector's actual marker should be maintained.
- evidence: read
- severity: high
- size: design
- cause: marker ownership inferred from id alone
- confidence: sure

## Renaming a page resets custom paint on its off-page tags
- where: packages/diagram/src/offPage/install.ts:89 (tagOps)
- scenario: Give an existing off-page tag a translucent text fill or a gradient background through the scene's text mark data, then rename the far page. Retexting reconstructs both paints from simple color strings and drops opacity or replaces the gradient with the theme background. The tag should retain its authored paint while the text and box change.
- evidence: read
- severity: medium
- size: function
- cause: retexting reconstructs paint from color
- confidence: sure

## Replacing the selection store misses the current controlled selection
- where: packages/diagram/src/mirrorSelection.ts:35 (useMirroredSelection)
- scenario: Mount the hook with `selected="a"`, then hand it an empty replacement selection store with the same prop. The push effect only keys on the prop value, so it never selects `a` in the replacement. When the next prop change does come through, the store finally synchronizes.
- evidence: read
- severity: medium
- size: function
- cause: push deduplication ignores store identity
- confidence: sure

## A split connector keeps tags after its endpoint dependencies are cleared
- where: packages/diagram/src/offPage/install.ts:135 (offPageOps)
- scenario: Call the scene's `setDependsOn(edgeId, undefined)` to detach a split connector while keeping the connector node. The edit reaches the edge, but it is skipped and keeps both tags and its stale split. With no stub, tag derivation falls back to the authored tag pose. The operation should remove the tags and clear the split.
- evidence: read
- severity: medium
- size: function
- cause: incomplete endpoint state bypasses split cleanup
- confidence: sure

## A locked connector can keep obsolete page links
- where: packages/diagram/src/offPage/install.ts:128 (offPageOps)
- scenario: Split a connector between pages 1 and 2, lock the connector, then rename page 2. The edit reaches the connector but skips even the tag that names the page, leaving the old page name. Moving an unlocked endpoint onto a third page likewise leaves the split metadata pointing at page 2 while the path uses the current endpoint. Locking the connector should preserve its authored fields while its generated page links track the diagram.
- evidence: read
- severity: medium
- size: design
- cause: connector lock suppresses derived marker maintenance
- confidence: sure

## Following an orphaned tag can return an undefined target id
- where: packages/diagram/src/offPage/follow.ts:42 (offPageTargetOf)
- scenario: Retarget a split connector to a one-element dependency list using `scene.setDependsOn`. A surviving from-tag still passes the split and array checks. Its target object has an undefined node despite the string contract, and default follow tries to select it. Target lookup should decline when the far endpoint is absent.
- evidence: read
- severity: low
- size: line
- cause: unchecked far dependency lookup
- confidence: sure

## A label drag can throw when the label is locked before release
- where: packages/diagram/src/moveLabelAction.ts:58 (commitLabelToScene)
- scenario: Start moving an editable edge label, then lock the label or its layer from a second view before releasing. The initial press was valid, but the commit still calls `scene.update`, which throws for a locked node. The commit should recheck editability, including the edge lock that the hit layer honors.
- evidence: read
- severity: medium
- size: function
- cause: editability is only checked during hit testing
- confidence: sure

## Port geometry stays at its old position when a container scrolls
- where: packages/diagram/src/portLayer.ts:80 (sceneParticipants)
- scenario: Paint the ports of a node in a scrollable container, then scroll it without editing the document. The world pose reader accounts for scroll, but the cached participant generation does not change. Both painted ports and indexed hits remain at the former positions while the node moves.
- evidence: read
- severity: medium
- size: function
- cause: port generation omits scroll generation
- confidence: sure

## A conforming participant scene can throw on its first node
- where: packages/diagram/src/portLayer.ts:61 (sceneParticipants)
- scenario: Supply the documented stand-in with one root node and the declared `renderOrderNodes`, `get`, `childrenOf`, and `overrides` members. Iteration calls `scenePoseFrame` and then reads `scene.composition.compose`, although `ParticipantScene` requires no composition. The declared stand-in should work or its type should require the missing member.
- evidence: read
- severity: medium
- size: design
- cause: cast hides the pose frame's composition requirement
- confidence: sure

## An angled wire can run through its perimeter port label
- where: packages/diagram/src/portLabels.ts:40 (portLabelBox)
- scenario: With the default gap, place a 40 by 14 label at a port at (0, 0) facing (0.8, -0.6). The horizontal branch puts the box at x=4..44 and y=-16..-2. The leaving wire passes through (4, -3) and then through the label interior. Placement should keep the label to one side of the actual departure ray.
- evidence: read
- severity: medium
- size: function
- cause: dominant-axis placement ignores the other normal component
- confidence: sure

## Replacing an outline leaves cached ports on the old shape
- where: packages/diagram/src/portAffordance.ts:229 (createPortAffordance)
- scenario: Paint ports on a diagram using a registered outline, then shadow that name with a narrower outline using `registerOutline`. The diagram shape subscription refreshes the box painting without a scene edit, but the port geometry and hit index are keyed only on the participant generation. Ports remain at the former outline until a scene edit or override invalidates their cache.
- evidence: read
- severity: medium
- size: function
- cause: cache keys omit outline registry changes
- confidence: sure

## A drawn mark keeps its old dimensions when its parent box resizes
- where: packages/diagram/src/marks.ts:145 (markSpecs)
- scenario: Build a data node with a unit-square path mark, then resize the node with `scene.setPose` from 100×60 to 150×60 under the default rigid composition. The mark is a child whose own pose still has width 100. Rigid composition takes the parent transform, and the mark painter stretches to the child's unchanged box. The mark should stretch over the resized node as documented.
- evidence: read
- severity: medium
- size: design
- cause: drawn mark size captured only at spec creation
- confidence: sure

## Port projection can attach to an invisible closing edge
- where: packages/diagram/src/onOutline.ts:42 (flattenRings)
- scenario: Use a custom stroke-only U outline `M0 0 L0 1 L1 1 L1 0` and a port slightly above and right of center. The outward ray crosses the right-hand stroke only when cast sufficiently sideways. For example, from (50,50) through (60,25) the ray exits through the open top at (70,0) before reaching x=100. The flattener invents the top segment, so the port snaps to empty space at (70,0) instead of keeping its authored position when the ray misses the stroke.
- evidence: read
- severity: low
- fix: packages/diagram/src/ports.ts
- size: design
- cause: implicit closure of open stroked subpaths
- confidence: sure

## Files read

packages/diagram/src/marks.ts
packages/diagram/src/mirrorSelection.ts
packages/diagram/src/moveLabelAction.ts
packages/diagram/src/offPage/endBox.ts
packages/diagram/src/offPage/follow.ts
packages/diagram/src/offPage/install.ts
packages/diagram/src/offPage/pagedFixture.ts
packages/diagram/src/offPage/split.ts
packages/diagram/src/offPage/tag.ts
packages/diagram/src/offPage/trait.ts
packages/diagram/src/offPage/useOffPageMarkers.ts
packages/diagram/src/onOutline.ts
packages/diagram/src/outline.ts
packages/diagram/src/overlays.tsx
packages/diagram/src/passOrder.ts
packages/diagram/src/payload.ts
packages/diagram/src/pbt.fixture.ts
packages/diagram/src/polyline.ts
packages/diagram/src/portAffordance.ts
packages/diagram/src/portLabels.ts
packages/diagram/src/portLayer.ts
<!-- done: 13 findings, files read: 21 -->
