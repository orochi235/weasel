## Replacing the scene can transfer an active symmetry session to another document
- where: packages/symmetry/src/useSymmetrySession.ts:52 (useSymmetrySession)
- scenario: Hold a symmetry group, then replace the scene prop with a separately loaded scene containing a symmetry group with the same saved node ID. The new controller activates that group and can rewrite its spec immediately. The session is supposed to turn off on scene replacement. If the ID is absent, the active controller clears but the returned held ID still stays set until a scene event or a toggle.
- evidence: read
- severity: medium
- size: function
- cause: held ID has no scene identity and the effects never reset it on scene replacement
- confidence: sure

## An equivalent spec object can reset an axis dragged on the canvas
- where: packages/symmetry/src/useSymmetrySession.ts:66 (useSymmetrySession)
- scenario: Pass an inline vertical mirror spec, drag the guide to turn the mirror, then rerender the parent for an unrelated UI change with a fresh vertical mirror spec object. The layout effect compares against the edited scene angle and resets it, adding an undo step. The hook promises that a fresh object with the same kind and angle changes nothing.
- evidence: read
- severity: medium
- size: function
- cause: the synchronization effect depends on spec object identity
- confidence: sure

## Baking places a derived copy back on its external inputs
- where: packages/symmetry/src/bakeCopies.ts:138 (followCopies)
- scenario: Put a mark with a pose derived from an ID list inside a vertical mirror group, with the referenced source outside that group. For a derivation that returns the source pose, the live reflection draws on the other side of the axis. Baking stores a reflected fallback pose but leaves its dependency pointing to the outside source, so effective pose resolution places the real copy over the original.
- evidence: read
- severity: medium
- size: design
- cause: copied derivation can override the carried pose using inputs that were never carried
- confidence: sure

## The lattice search can discard valid points well below the copy cap
- where: packages/symmetry/src/wallpaper.ts:114 (latticePoints)
- scenario: Use angle 0, spacing and row spacing 120, and drag the row nearly parallel to the step, to a row angle near 0.001 radians, with the default extent. Both index axes are budgeted together as a square, giving a search radius near 61. Valid points such as index (1, 0) at (120, 0) are discarded even though far fewer than 4097 points lie inside that radius. The cap should retain the nearest valid points up to the copy limit.
- evidence: read
- severity: medium
- size: design
- cause: a conservative index rectangle budgets empty space in the skew lattice
- confidence: sure

## Baking a clip factory can clip the reflected instance on the wrong side
- where: packages/symmetry/src/bakeCopies.ts:77 (addInstance)
- scenario: Bake the vertical mirror and clipLeft factory from bake.keeps.test.ts. The live renderer evaluates the clip at the source pose and mirrors the resulting left-half path along with the rectangle, so the copy shows on the right. Baking calls the same factory on the mirrored pose, but the factory uses only x and y and still returns the left half. Both baked instances show on the left.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bake.ts, packages/symmetry/src/bakeCopies.ts
- size: design
- cause: a world-space clip factory is treated as equivariant under the copy affine
- confidence: sure

## Equivalent parallax settings cause bake to skip reproducible copies
- where: packages/symmetry/src/bakeCopies.ts:26 (samePlane)
- scenario: Put the symmetry group on an ordinary layer and its mark on a second layer configured with parallax pan 1 and default zoom. Core treats both layers as following the camera identically. Bake compares the configuration objects, reports the mark in skipped, and removes its live copies despite being able to store them exactly.
- evidence: read
- severity: medium
- size: function
- cause: raw parallax settings are compared instead of their effective plane
- confidence: sure

## A structural group on another plane can hide copyable descendants from bake
- where: packages/symmetry/src/bakeCopies.ts:101 (copySubtree)
- scenario: Under a symmetry group on the main layer, put an unclipped, unpainted group on a parallax layer and a mark within it back on the main layer. The live traversal maps the symmetry directly into the mark's own plane, which is already the symmetry group's plane. Bake returns at the structural group and never makes or reports the mark's missing copy.
- evidence: read
- severity: medium
- size: design
- cause: a plane mismatch on a container prunes all its descendants
- confidence: sure

## Baking a scrolled symmetry group loses the scroll through a derived envelope
- where: packages/symmetry/src/bake.ts:74 (bakeInBatch)
- scenario: Scroll a symmetry group in a composing scene with an ordinary union-of-children group directly inside it and a mark inside that envelope. The mark takes its frame and scroll from the symmetry group. Bake captures shown poses only for direct children and writes the envelope's fallback pose, which the derivation overrides and which supplies no child frame. Both the original mark and its baked copy lose the scroll displacement.
- evidence: read
- severity: medium
- size: function
- cause: shown pose capture stops at the direct-child level even through derived envelopes
- confidence: sure

## Locking a group during a guide drag prevents cancellation from restoring it
- where: packages/symmetry/src/frames.ts:79 (restorer)
- scenario: Preview an angle drag, lock the group or its layer while the drag is held, then cancel. Restoring the previous angle calls scene.update on the locked node and throws. The preview remains in the scene without an undo step.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: preview rollback writes the group through the normal edit lock
- confidence: sure

## A second preview can make cancel erase an intervening edit to the dragged field
- where: packages/symmetry/src/frames.ts:75 (restorer)
- scenario: Move an angle handle, call controller.update to set a different angle while the drag is held, move the handle again, and cancel. The second preview overwrites the intervening angle, and cancel restores the press-time angle because it only saved the latest output of the preview. The intervening committed update should survive cancel.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: the rollback baseline never absorbs edits between previews
- confidence: sure

## Activating a saved locked group can throw from the session layout effect
- where: packages/symmetry/src/useSymmetrySession.ts:65 (useSymmetrySession)
- scenario: Reopen a document with a locked horizontal symmetry group and a vertical symmetry preference, then toggle symmetry on. The hook selects the saved group and attempts controller.update from its layout effect. Core throws on the locked update, so toggling can fail at the React boundary.
- evidence: read
- severity: medium
- size: function
- cause: automatic session spec synchronization does not check the target's editability
- confidence: sure

## A flattened group can emit a guide path with NaN coordinates
- where: packages/symmetry/src/guide.ts:151 (clipToBox)
- scenario: Use the singular frame [0, 0, 0, 1] from the bake tests, a horizontal mirror axis, and a center on screen. Projection collapses the guide's direction to (0, 0). Both slab tests accept the stationary point and leave the interval at negative and positive infinity, then multiply infinity by zero to build the endpoints. The guide should have a finite axis consistent with the singular-frame fallback used by the live copies.
- evidence: read
- severity: low
- size: function
- cause: a zero direction reaches unbounded line clipping
- confidence: sure

## Editing one axis preset can change it for every symmetry session
- where: packages/symmetry/src/settings.ts:31 (symmetrySpecFor)
- scenario: An app takes symmetrySpecFor('vertical') and sets its angle to a custom starting angle before passing it to controller.create. The return type permits assigning angle. Later calls requesting the vertical preference receive the custom angle because the function exposes the shared preset object.
- evidence: read
- severity: low
- size: line
- cause: mutable shared preset returned by reference
- confidence: sure

## Canceling a center drag shifts content inserted while the drag was held
- where: packages/symmetry/src/frames.ts:66 (restorer)
- scenario: Preview a center move from x=100 to x=140, insert a child at world x=180 into the active group, then cancel the drag. The new child is stored in the previewed frame at local x=40. Cancel restores the group to x=100, and the press-time child list excludes the insertion, so the committed child jumps to x=140. The center preview should roll back while the insertion keeps its world location.
- evidence: read
- severity: medium
- size: function
- cause: the rollback only accounts for children present at press time
- confidence: sure

## The canvas guide and drag use camera coordinates for groups on parallax layers
- where: packages/symmetry/src/controller.ts:176 (symmetryContribution)
- scenario: Activate a symmetry group on a layer with half-speed pan, then pan the camera. The content and its symmetry axis follow the layer view, but the guide projects the layer's center through the camera view, putting the handles and axis elsewhere. The action also treats camera-world pointer displacement as layer-world displacement when editing the group.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/guide.ts, packages/symmetry/src/handleDrag.ts
- size: design
- cause: the guide and drag omit the layer-to-camera coordinate conversion
- confidence: sure

## Files read

packages/symmetry/src/bake.ts
packages/symmetry/src/bakeCopies.ts
packages/symmetry/src/carry.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/react.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/useSymmetrySession.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 15 findings, files read: 15 -->
