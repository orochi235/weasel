# Findings: symmetry

## A symmetry group's copies ignore the rotation (and mirror/scale) its world pose carries, so rotating the group or its container breaks the symmetry
- where: packages/symmetry/src/group.ts:69 (symmetryCopies)
- scenario: scene on `RIGID_POSE_COMPOSITION` (closure `rigid`); a mirror group (angle π/2) holds a stroke on its left. The user rotates the symmetry group itself (its pose gets `rotation: θ`) or a container above it. Core's render (`buildSceneTree.ts:201`) passes the composed world pose, rotation included, to `copiesFromPose`; the children rotate with the frame, but `symmetryCopies` reads only `centerOfPose(pose)` and reflects across `spec.angle` in world. So the mirrored half stays reflected across a world-vertical axis and no longer matches the rotated original. Expected: the copies turn with the frame (axis at `spec.angle + θ`), so the drawing rotates rigidly. The guide (`symmetryOf`/`guideHandles`), `editSymmetries` and `bakeSymmetry` all inherit the same world-angle reading, so they agree with each other but not with the frame. A scaled container likewise leaves a repeat's `spacing` and a wallpaper's lattice in unscaled world units.
- evidence: read (buildSceneTree.ts:220 composes `pose` before line 201 passes it; composePose.ts RIGID composition)
- severity: medium
- fix: packages/symmetry/src/group.ts, packages/symmetry/src/guide.ts, packages/symmetry/src/handleDrag.ts
- size: design
- cause: copies built from center only, frame linear part dropped
- confidence: likely

## A modified press on a guide handle has no pointerDown/click binding, so the handle's claim is not taken when Shift (or another modifier) is held
- where: packages/symmetry/src/controller.ts:170 (createSymmetry, contribution.bindings)
- scenario: the drag binding is `mods: ANY_MODS`, but the `pointerDown` and `click` bindings that the comment says a handle press needs state no `mods`, and a spec with no `mods` matches only an unmodified input (taxonomy rule). The action's own doc tells users Shift constrains the axis, so Shift is often down before the press. Shift+press on the knob or center: no symmetry binding matches the pointer-down or a click that never becomes a drag. Then the guard the comment describes is gone for that press, and whatever the press would otherwise reach (for example a Shift-click selection toggle on the shape under the handle) can run. Expected: the same `mods: ANY_MODS` on all three bindings.
- evidence: read (comment at controller.ts:168–169; CLAUDE.md taxonomy note on `mods`)
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: line
- cause: missing `mods: ANY_MODS` on two bindings
- confidence: likely

## The guide recomputes `reachFrom` over the whole active subtree, nested copies multiplied out, on every draw and every hover hit test
- where: packages/symmetry/src/controller.ts:150 (guide `current`), packages/symmetry/src/frames.ts:53 (reachFrom)
- scenario: `current()` calls `reachFrom` each time, and both `draw` and `hitTest` (each pointer move over the canvas) call `current()`. `reachFrom` composes every nested group's copies with the ones above it (`copies.flatMap(...)`) with no cap and no cache, then transforms four corners per copy per descendant. An active mirror group holding a wallpaper (up to 4096 copies) and 100 leaves costs ~1.6M point transforms plus a `copiesFromPose` per hover move; a wallpaper nested in a wallpaper reaches ~16.8M affines per call. Expected: reach cached per scene revision (or bounded), not rebuilt per pointer move.
- evidence: read
- severity: low
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/frames.ts
- size: function
- cause: uncached reach, unbounded nested copy product
- confidence: sure

## `DEFAULT_SYMMETRY.extent` is handed out by reference, so mutating a read spec's or a new group's extent changes the default for every group
- where: packages/symmetry/src/group.ts:51 (symmetrySpecOf), packages/symmetry/src/group.ts:104 (symmetryGroupSpec)
- scenario: `symmetrySpecOf` copies `DEFAULT_SYMMETRY` shallowly; when the stored spec lacks `extent` the returned `spec.extent` is `DEFAULT_SYMMETRY.extent` itself (only the invalid-extent branch copies it). `symmetryGroupSpec` likewise stores `{ ...DEFAULT_SYMMETRY, ...opts.symmetry }`, putting the shared default object into scene data. A caller that edits `ctrl.read(id).spec.extent.width = 900` before passing it back, or a scene whose data is mutated in place, changes the default extent of every group created or read afterward. Expected: a fresh copy of the extent in both places (or a frozen default), as the invalid branch already does.
- evidence: read
- severity: low
- fix: packages/symmetry/src/group.ts, packages/symmetry/src/kinds.ts
- size: line
- cause: shared mutable default object
- confidence: sure

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 4 findings, files read: 11 -->
