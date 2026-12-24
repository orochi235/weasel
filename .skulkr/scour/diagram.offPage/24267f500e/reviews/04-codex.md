## Replacing the selection store leaves the controlled pick in the old store
- where: packages/diagram/src/mirrorSelection.ts:35 (useMirroredSelection)
- scenario: Mount with selected "a" and a fresh store, then replace the store with another empty one while keeping selected "a". The new store stays empty because the push is keyed only by the selected value. It should receive "a" as the old store did on mount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applied prop tracked without store identity
- confidence: sure

## A duplicate controlled ID can leave an unrelated node selected
- where: packages/diagram/src/mirrorSelection.ts:8 (agrees)
- scenario: With "a" and "b" selected, pass ["a", "a"] as the documented set of selected IDs, for example after combining two lists that both contain "a". The lengths match and both membership tests succeed, so "b" stays selected. Membership of the requested set is only "a".
- evidence: read
- severity: low
- fix:
- size: function
- cause: array length used as distinct set cardinality
- confidence: sure

## Renaming a page overwrites authored off-page tag paints
- where: packages/diagram/src/offPage/install.ts:98 (tagOps)
- scenario: Set the text fill of an existing tag to a solid paint with opacity 0.5, then rename its far page. The pass preserves the color string but replaces the entire fill with a fresh solid paint, losing opacity. A gradient or an explicitly cleared fill similarly falls back to the default. Retexting should retain the tag's paint settings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retagging reconstructs paint objects from color strings
- confidence: sure

## Removing the connector trait leaves its generated tags behind
- where: packages/diagram/src/offPage/install.ts:60 (reached)
- scenario: With the marker pass installed, clear a split edge's data trait with scene.update while keeping the scene node and its dependencies. Both tags still depend on the existing ID, and the pass skips the former connector because diagramEdgeOf now returns null. The old far-page labels remain as nodes even though the connector no longer exists as a diagram edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reconciliation only considers nodes with a current edge trait
- confidence: sure

## Following a tag can use a nonexistent destination after a connector dependency edit
- where: packages/diagram/src/offPage/follow.ts:42 (offPageTargetOf)
- scenario: Change an existing split connector's dependsOn from [source, target] to [source] through scene.setDependsOn, leaving the edge data and tags in place. The marker pass skips the incomplete endpoint pair, and following the source tag returns a target with node undefined while retaining the old page. It should decline when there is no far endpoint to select.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/install.ts
- size: function
- cause: dependency array checked without checking its destination entry
- confidence: sure

## An off-page marker edit can delete an unrelated scene node
- where: packages/diagram/src/offPage/install.ts:79 (tagOps)
- scenario: Import a connector called "wire" and a separate annotation called "wire/offpage-from", both with endpoints on the same page. On an edit reaching the connector, tagOps treats the annotation as a generated marker solely from its ID and deletes it. On a split, the same collision can instead retext and resize the annotation. Reconciliation should verify marker ownership before mutating the occupant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated ID used as the sole ownership check
- confidence: sure

## The outline ray can attach a port to an invisible closing segment
- where: packages/diagram/src/onOutline.ts:41 (flattenRings)
- scenario: Give a stroke-only participant the unit path "M0 0 L0 1 L1 1 L1 .5 L0 .5 L1 0". Its north port ray crosses the visible diagonal at unit (0.5, 0.25), but flattenRings adds a segment from (1, 0) back to (0, 0). The farthest-hit rule attaches the port to (0.5, 0), where the stroke draws nothing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/ports.ts
- size: design
- cause: open stroke subpaths closed unconditionally for port projection
- confidence: sure

## A slanted port lead can run through its label
- where: packages/diagram/src/portLabels.ts:40 (portLabelBox)
- scenario: Set a labeled port's normal to (0.8, -0.6) and give its label size 24 by 12. Relative to the port, the default-gap box spans x=4..28 and y=-14..-2. A wire leaving along the declared normal passes through (8, -6), inside the label. Placement should account for the lead direction when choosing the side of the wire.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dominant-axis branch always places the label on the same transverse side
- confidence: sure

## A label drag can overwrite placement after its edge becomes locked
- where: packages/diagram/src/moveLabelAction.ts:58 (commitLabelToScene)
- scenario: Start dragging an editable edge label, lock only its connector from a host control during the drag, and release the pointer. The label remains writable and the default commit updates it even though labelEditable now declines this same edit because its edge is locked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editability checked at hit time only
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
<!-- done: 9 findings, files read: 21 -->
