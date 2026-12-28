## A replacement scene can inherit the old scene's live symmetry session
- where: packages/symmetry/src/useSymmetrySession.ts:52 (useSymmetrySession)
- scenario: Rerender a mounted session with a different scene while it holds a group. If both scenes contain a saved copy of that group's ID, the new controller immediately activates the replacement scene's group. If the ID is absent, the controller stays inactive but the hook keeps returning the old held ID until a later scene notification. Scene replacement should clear the session in both cases.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/useSymmetrySession.ts
- size: function
- cause: held state has no scene identity and the subscription does not validate on setup
- confidence: sure

## An equivalent spec object can undo a guide edit or recreate an undone edit
- where: packages/symmetry/src/useSymmetrySession.ts:62 (useSymmetrySession)
- scenario: Pass an inline vertical-mirror spec, turn on the session, drag the guide to a different angle, then rerender the parent for an unrelated reason. A fresh object with the original kind and angle reruns the effect and records a new history edit restoring the vertical axis. The hook promises that a fresh object with the same two values changes nothing.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/useSymmetrySession.ts
- size: line
- cause: effect depends on spec object identity
- confidence: sure

## A nearly parallel lattice can lose every in-extent point despite spare copy capacity
- where: packages/symmetry/src/wallpaper.ts:98 (latticePoints)
- scenario: Use 20-unit step and row spacing, angle 0, row angle 0.001 radians, and extent { x: 100, y: 0, width: 700, height: 500 }. The valid lattice includes the ordinary step at (100, 0). The inverse bounds contain millions of index pairs, so the search budgets a radius of only tens of units, then rejects every point because the extent starts at distance 100. The closest valid points should fill the available copy slots.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/wallpaper.ts
- size: design
- cause: search budget is spent on an origin-centered index box and enforced as a world-radius cutoff
- confidence: sure

## Editing a returned axis spec changes all later callers' settings
- where: packages/symmetry/src/settings.ts:31 (symmetrySpecFor)
- scenario: A caller initializes a group's editable settings with symmetrySpecFor('vertical') and sets its angle to 0. That assignment typechecks and mutates the shared preset, so the next caller asking for vertical gets a horizontal mirror.
- evidence: read
- severity: low
- fix: packages/symmetry/src/settings.ts
- size: line
- cause: mutable return value aliases the preset table
- confidence: sure

## Baked copies can clip the opposite half of a shape from live copies
- where: packages/symmetry/src/bakeCopies.ts:77 (addInstance)
- scenario: Take the clipped group in bake.keeps.test.ts with the clipLeft factory, a vertical axis at x=0 and a mark straddling that axis. The live mirror reflects the left-half clip together with its mark, showing the right half of the mirrored mark. Baking calls the same factory on a mirrored pose at x=0, but clipLeft only reads x and y and still returns the left-half world path. The baked instance therefore shows the left half.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bakeCopies.ts, packages/symmetry/src/bake.ts
- size: design
- cause: the factory is reevaluated on the carried pose instead of carrying its produced world path
- confidence: sure

## Baking a scrolled group shifts originals under a derived child
- where: packages/symmetry/src/bake.ts:74 (bakeInBatch)
- scenario: In a composed scene, put a derived union group directly inside a symmetry group, then put a rect inside that union group. Scroll the symmetry group by 100 units and bake. keepContentsPut rebases the rect to its document position, then keepShown writes only the union group's stored pose. Its effective pose still derives from the rect and it provides no frame, so the rect loses the scroll shift and its baked mirror is formed from the displaced rect too.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bake.ts, packages/symmetry/src/bakeCopies.ts
- size: function
- cause: shown-pose preservation visits only immediate children instead of nodes held through envelopes
- confidence: sure

## A lock set during a drag leaves its untracked preview in the scene
- where: packages/symmetry/src/frames.ts:77 (restorer)
- scenario: Start an angle drag and move it once, then lock the symmetry group or its layer and cancel. The preview already changed the angle without history. Restoration calls scene.update under the new lock and throws, leaving the preview in the document. The next move before cancellation can also throw through ctrl.preview.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: the drag checks the lock only at start and its own rollback uses lock-guarded writes
- confidence: sure

## Canceling a center drag can revert a child edit made between moves
- where: packages/symmetry/src/frames.ts:75 (restorer)
- scenario: In a composed scene preview a center move, reposition a child with an ordinary scene edit, preview a second center move and cancel. The second preview rebases the edited child to keep its new world position, and wrote records that rebased pose as its own. On cancel it matches the snapshot and restores the child's press-time local pose, erasing the external move. The center should return while the child's independent move survives.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts
- size: design
- cause: rollback compares against the latest preview but always restores the press-time baseline
- confidence: sure

## A collapsed frame can produce a guide line with nonfinite endpoints
- where: packages/symmetry/src/guide.ts:151 (clipToBox)
- scenario: Place a horizontal mirror at a visible center under a legal frame with linear transform [0, 0, 0, 1]. The copy generator falls back to a world-space horizontal mirror for the singular frame, but the guide projects the axis through that frame and passes direction (0, 0) to clipToBox. Both axes skip clipping, giving endpoints computed with 0 multiplied by infinity. The guide should describe the same world-space axis as the copies.
- evidence: read
- severity: low
- fix: packages/symmetry/src/guide.ts, packages/symmetry/src/group.ts
- size: function
- cause: singular-frame fallback differs between guide projection and copy generation
- confidence: sure

## carryPose promises literal pose fields it can remove or replace
- where: packages/symmetry/src/carry.ts:43 (carryPose)
- scenario: Carry a typed pose with required rotation: 0 through a quarter turn. The return type still says rotation is the literal 0, but the value is pi/2. If the input has a required identity transform and the resulting pose needs no transform, the returned field can also be absent, so a typechecked read of result.transform[0] throws.
- evidence: read
- severity: low
- fix: packages/symmetry/src/carry.ts
- size: design
- cause: generic return preserves the caller's original field types across rewritten fields
- confidence: sure

## A nested symmetry create can choose an illegal default layer
- where: packages/symmetry/src/controller.ts:151 (createSymmetry.create)
- scenario: In a scene with an unlocked background layer and a foreground group above it, call create({ center, parent: foregroundGroup }) with no explicit layer. insertLayerOf returns the background, and scene.add throws because the child would render below the parent. An omitted layer should resolve to a legal child layer when a parent was supplied.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: line
- cause: parented insertion uses the root layer default
- confidence: sure

## Moving the center of a boxed symmetry group collapses its clip
- where: packages/symmetry/src/controller.ts:129 (createSymmetry.write)
- scenario: Add a boxed symmetry group with symmetryCopies, a 200-by-200 pose and clip: 'outline', then move its center with controller.update. The original and mirrored contents once visible through its box disappear when the controller overwrites the width and height with zeros. Moving the center should translate the box and preserve the size of its clipping region.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: function
- cause: recentering uses the empty-pose constructor for an existing box
- confidence: sure

## A baked copy can snap back to an external dependency's pose
- where: packages/symmetry/src/bakeCopies.ts:122 (copySubtree)
- scenario: Put a mark in a vertical mirror at x=0 with an explicit dependency on an outside mark at x=30 and a derivePose callback returning that dependency's pose. The live copy reflects the derived mark to the other side. Baking stores a reflected fallback, but retains the external lookup and callback, which answer the same original-side pose for both real marks. The baked copy should initially land where it drew.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bakeCopies.ts
- size: design
- cause: copied derivations can override the carried pose with untransformed external inputs
- confidence: sure

## Canceling a drag adds a symmetry spec to data that originally omitted it
- where: packages/symmetry/src/frames.ts:82 (restorer)
- scenario: Open a group recognized by its registered copies function whose data is { label: 'Sketch' }. The group reads the default mirror spec. Preview an angle drag and cancel it without another edit. The angle is restored, but the document now contains { label: 'Sketch', symmetry: {} } and a save retains it. Cancel should return the original data, including the absence of the property.
- evidence: read
- severity: low
- fix: packages/symmetry/src/frames.ts
- size: function
- cause: empty and missing stored specs are normalized to the same rollback baseline
- confidence: sure

## Moving a group with its own singular transform drags its originals along
- where: packages/symmetry/src/controller.ts:131 (createSymmetry.write)
- scenario: Put a symmetry group at the root with transform [0, 0, 0, 1] and a child rect. Move the center 100 units along x. centerUnder accepts the root coordinate and setPose moves the group; the new frame cannot express any child pose that keeps the rect at its previous x. keepContentsPut reports the unplaced child, but the controller discards that result and commits the displaced original.
- evidence: read
- severity: low
- fix: packages/symmetry/src/controller.ts
- size: function
- cause: the center write ignores failed child rebases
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
