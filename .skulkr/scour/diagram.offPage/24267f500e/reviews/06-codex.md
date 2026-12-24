## A replacement canvas loses the controlled selection
- where: packages/diagram/src/mirrorSelection.ts:35 (useMirroredSelection)
- scenario: Replace the canvas selection store while keeping selected="node-a". The new store starts empty, but the push effect only depends on the prop key and the ref still records that key. The new canvas should select node-a.
- evidence: read
- severity: medium
- size: function
- cause: push guard ignores selection store identity
- confidence: sure

## Page renaming discards authored tag paint
- where: packages/diagram/src/offPage/install.ts:100 (tagOps)
- scenario: Set a tag's fill to a solid color with reduced opacity, then rename its far page. The text rewrite rebuilds fill from just the color and discards opacity, making the tag fully opaque. Retexting should preserve the existing paint.
- evidence: read
- severity: medium
- size: function
- cause: replacement paint reconstructed from color alone
- confidence: sure

## Ports stay at their old positions when a container scrolls
- where: packages/diagram/src/portLayer.ts:80 (sceneParticipants)
- scenario: Paint and hit-test ports on a node inside a scrollable container, then scroll the container without editing the scene. The node moves, but the cached port regions and index use the unchanged scene version and override generation. The ports should move with the node.
- evidence: read
- severity: medium
- size: function
- cause: generation omits scroll offsets
- confidence: sure

## A scene stand-in accepted by the port source throws on its first node
- where: packages/diagram/src/portLayer.ts:63 (sceneParticipants)
- scenario: Supply the documented minimal stand-in with a root node, get, childrenOf, renderOrderNodes and overrides.read. Iterating the source calls frame.world, which dereferences composition.compose. ParticipantScene does not require composition, so this typechecks and throws.
- evidence: read
- severity: medium
- size: design
- cause: scene composition read through unchecked cast
- confidence: sure

## Locking a label during a drag makes release throw
- where: packages/diagram/src/moveLabelAction.ts:56 (commitLabelToScene)
- scenario: Start dragging an editable label and lock its layer through the host before release. The default commit still calls scene.update, which throws for a locked node. The drag should decline the edit when the target becomes locked.
- evidence: read
- severity: medium
- size: function
- cause: editability checked at hit time only
- confidence: sure

## A dragged label commits against an old route after the edge moves
- where: packages/diagram/src/moveLabelAction.ts:100 (spotAt)
- scenario: While dragging a label on a horizontal edge, move one endpoint through the scene API so the edge becomes diagonal. The preview and final station use the horizontal path captured at press, but the committed station derives against the diagonal path. The label jumps away from the preview on release.
- evidence: read
- severity: medium
- size: function
- cause: press-time path reused for final placement
- confidence: sure

## A reconnected off-page edge can keep tags that lead nowhere
- where: packages/diagram/src/offPage/install.ts:135 (offPageOps)
- scenario: A host makes an existing split edge temporarily incomplete by clearing one dependency. The pass skips it and keeps its split and tags. With a one-element dependency list, following the from tag also returns undefined as the target node. The incomplete edge should lose its split and tags.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/follow.ts
- size: function
- cause: incomplete edges are skipped before split cleanup
- confidence: likely

## Corner port labels sit in the path of the wire
- where: packages/diagram/src/portLabels.ts:42 (portLabelBox)
- scenario: Label a southeast port at (100,100) with normal (√½,√½) and route a connector out along that diagonal. With the default gap the label starts at (104,104), exactly where the wire enters it. The placement should put the label to one side of the outgoing line.
- evidence: read
- severity: medium
- size: function
- cause: corner placement offsets along the wire
- confidence: sure

## An open stroked outline gains an invisible edge for port placement
- where: packages/diagram/src/onOutline.ts:42 (flattenRings)
- scenario: Use a stroke-only custom outline M0 0 L0 1 L1 1 L1 0. The north ray reports a hit at the middle of the open top because flattenRings adds a closing segment. The ray should find no crossing on the painted path there.
- evidence: read
- severity: low
- size: function
- cause: implicit closure applied to open strokes
- confidence: sure

## Registered outline changes redraw nodes but leave cached ports on the old shape
- where: packages/diagram/src/portAffordance.ts:227 (createPortAffordance)
- scenario: Give a node corner ports and an outline name, then shadow that registered outline with a diamond. Shape registration refreshes the painter, but the port geometry and hit index are cached by the participant generation. Without a scene edit the corner ports still sit where the former outline put them.
- evidence: read
- severity: medium
- size: function
- cause: cache key omits outline registry changes
- confidence: sure

## Off-page tags keep a connector's old layer
- where: packages/diagram/src/offPage/install.ts:85 (tagOps)
- scenario: Split a connector and retag it onto a different layer with scene.setLayer. Each tag is a follower, not a child of the connector, so it keeps its old layer. A view that paints only the connector's new layer shows the stubs without tags, while one that paints only the old layer can show orphan tags.
- evidence: read
- severity: medium
- size: function
- cause: connector layer copied only on tag insertion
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

<!-- done: 11 findings, files read: 21 -->
