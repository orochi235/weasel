## Baking a scrolled symmetry group leaves contents under an envelope at their old document positions
- where: packages/symmetry/src/bake.ts:74 (bakeInBatch)
- scenario: In a box-composing scene, group two shapes inside a symmetry group using an ordinary child-derived group, scroll the symmetry group by 40 px, then bake. The shown-pose snapshot covers the envelope alone. Its effective pose still comes from the two shapes, whose stored poses were rebased to their unscrolled document positions. Both originals jump by 40 px. They should keep their shown positions.
- evidence: read
- severity: medium
- size: function
- cause: shown-pose snapshot stops at immediate children
- confidence: sure


## Replacing a session scene can leave symmetry stuck on in the UI
- where: packages/symmetry/src/useSymmetrySession.ts:52 (useSymmetrySession)
- scenario: Enable symmetry in scene A and switch the mounted hook to scene B, which has no matching group. The effect clears the new controller's active group but leaves held set to A's id until a scene notification. The UI still reports symmetry on, and the first toggle merely clears the stale id. If B contains the same id, it is activated and may be rewritten immediately even though replacing the scene is documented to end the session.
- evidence: read
- severity: medium
- size: function
- cause: held id outlives its owning scene
- confidence: sure

## A fresh equivalent spec can reset a dragged axis and add an undo step
- where: packages/symmetry/src/useSymmetrySession.ts:66 (useSymmetrySession)
- scenario: Pass an inline spec with a vertical mirror angle, turn the axis using the guide, then rerender the host with the same spec values. The fresh object's identity reruns the effect and controller.update restores the vertical angle in a separate undo step. The hook promises a fresh object with the same kind and angle changes nothing.
- evidence: read
- severity: medium
- size: line
- cause: effect tracks spec identity
- confidence: sure

## A lock applied during a drag prevents cancel from restoring the preview
- where: packages/symmetry/src/frames.ts:81 (restorer)
- scenario: Drag a mirror knob, lock its group or layer after the first preview, and cancel. The restore calls scene.update on the locked group, which throws. The untracked preview angle remains in the document. A center preview runs into the same refusal at setPose. Cancel should remove the preview while preserving the new lock.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: restoration uses guarded setters after the lock changes
- confidence: sure

## Center drag cancellation restores poses into the wrong parent frame after a reparent
- where: packages/symmetry/src/frames.ts:91 (restorer)
- scenario: With composed box poses, preview moving a symmetry center from x=100 to x=150, so a child's stored x changes from 20 to -30. During the drag use scene.move to move the child to a different framed parent without writing its pose. Cancel restores that child's x to 20 under the new parent, displacing it by 50 px. The cancellation should preserve the reparent and the child's current placement in the new frame.
- evidence: read
- severity: medium
- size: function
- cause: saved pose compared without its parent frame
- confidence: sure

## A drag commit overwrites a later edit to the same symmetry field
- where: packages/symmetry/src/handleDrag.ts:135 (createSymmetryHandleAction)
- scenario: Drag an angle to 30 degrees, then set the angle to 60 degrees through the symmetry controls or controller before releasing, with no intervening move. The restore correctly leaves the newer value alone, but commit reapplies the whole last preview and changes it back to 30. The newer edit should survive as the restorer contract describes.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: commit ignores which preview fields are still current
- confidence: sure

## A symmetry guide drifts away from a group on a parallax layer
- where: packages/symmetry/src/controller.ts:176 (symmetryContribution)
- scenario: Create a symmetry group and draw on a layer with pan 0.5, then pan the camera horizontally by 100 pixels at unit zoom. The renderer moves the group's content by 50 pixels, while the screen-space guide projects the group's layer-space center with the outer view and shifts it by 100. The visible axis and the handle hit locations should follow the layer's symmetry center.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/guide.ts, packages/symmetry/src/handleDrag.ts
- size: design
- cause: layer-space poses read as camera-world poses
- confidence: sure

## Baking skips copies on layers whose parallax settings are equivalent
- where: packages/symmetry/src/bakeCopies.ts:26 (samePlane)
- scenario: Set the symmetry group's layer parallax to { pan: 0.5 } and its child's layer parallax to { pan: { x: 0.5, y: 0.5 }, zoom: 1 }. Core derives identical views for both at every camera position. Bake compares the settings structurally, drops the child's mirror copy, and reports it skipped even though its pose can preserve the live result.
- evidence: read
- severity: medium
- size: function
- cause: structural comparison of unnormalized plane options
- confidence: sure

## A different-plane container suppresses baking of same-plane descendants
- where: packages/symmetry/src/bakeCopies.ts:101 (copySubtree)
- scenario: Use three layers in order: a normal layer for the mirror group, a parallax layer for an ordinary child container, and another normal layer for the container's mark. With no clip or own drawing on the intermediate group, core draws the live mirror of the mark in the mirror group's plane. Bake returns at the intermediate group, so the mark's mirror disappears even though its pose can preserve the copy.
- evidence: read
- severity: medium
- size: function
- cause: a node's plane rejection prunes its entire subtree
- confidence: sure

## A procedural clip can cut the opposite side of a baked mirror copy
- where: packages/symmetry/src/bakeCopies.ts:77 (addInstance)
- scenario: Use the clipLeft fixture in packages/symmetry/src/bake.keeps.test.ts, which clips to the 100 px left of the group's center. Core reflects that clip along with the live mirror copy, revealing the copy's right half. After baking, clipLeft runs on the carried pose, ignores its transform, and clips the baked copy to the left again. The test checks callback identity rather than the displayed result.
- evidence: read
- severity: medium
- size: design
- cause: reevaluating a clip callback does not commute with carrying its path
- confidence: sure

## A nearly parallel wallpaper lattice drops valid copies well before its cap
- where: packages/symmetry/src/wallpaper.ts:95 (latticePoints)
- scenario: Set both spacings to 10 px, the step horizontal, and drag the row direction to about 0.1 degrees with the default extent. Many thousands of points fit and should fill the 4096-copy allowance. The centered index search box reaches only about 512 indices on each side, and its radius of about 9 px then excludes every diagonal except i = -j. The search returns about 1025 points and the wallpaper visibly drops most of its intended copies.
- evidence: read
- severity: medium
- size: design
- cause: bounding-box search budget is spent on mutually cancelling indices
- confidence: sure

## An in-flight handle drag can edit a replacement node with the same id
- where: packages/symmetry/src/handleDrag.ts:124 (createSymmetryHandleAction)
- scenario: Start dragging a symmetry handle, then load a document into the same scene with a symmetry group of the same id, and move or release the pointer. The captured id still resolves, so the drag overwrites the replacement's symmetry using the first group's press state. The scene exposes incarnation tokens for this exact replacement case, but the action keeps only the id.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts, packages/symmetry/src/frames.ts
- size: function
- cause: drag target identified by reusable id alone
- confidence: sure

## Enabling a session can throw from a layout effect on a saved locked group
- where: packages/symmetry/src/useSymmetrySession.ts:65 (useSymmetrySession)
- scenario: Reopen a document whose first top-level symmetry group is locked and mirrors horizontally, with the app preference set to vertical. Toggle symmetry on. The hook chooses that existing group and calls controller.update from its layout effect. The lock guard throws, so an ordinary toggle can fail the React tree. The session should handle the locked group without attempting a forbidden write.
- evidence: read
- severity: medium
- size: function
- cause: session preference sync assumes held groups are writable
- confidence: sure

## The session can overwrite fields outside the kind and angle it owns
- where: packages/symmetry/src/useSymmetrySession.ts:65 (useSymmetrySession)
- scenario: Turn on a session for a saved group with a custom extent, and pass a full SymmetrySpec such as DEFAULT_SYMMETRY as the hook's kind-and-angle argument. A full spec structurally satisfies the declared Pick type. If the saved group's kind or angle differs, the effect forwards the whole object to controller.update and replaces unrelated fields, including the extent. If the kind and angle already match, the effect leaves all those fields alone.
- evidence: read
- severity: low
- size: line
- cause: type projection is not a runtime projection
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

<!-- done: 14 findings, files read: 15 -->
