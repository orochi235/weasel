## Baking a functional clip can cut away the entire baked copy
- where: packages/symmetry/src/bakeCopies.ts:69 (addInstance)
- scenario: Give a symmetry group a clipFromPose callback returning the fixed world rect (0, 0, 5, 5), like the copying container in core's buildSceneTree.copies.test.ts. Place a small mark inside and repeat it 20 units to the right. The renderer transforms the existing clip along with the live copy. Bake instead reattaches the callback and gets the original rect again, so the baked mark at x=20 is clipped away.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bake.ts
- size: design
- cause: recomputing the clip from the carried pose instead of carrying the evaluated clip
- confidence: sure

## Canceling a symmetry drag after locking the group leaves its preview behind
- where: packages/symmetry/src/frames.ts:77 (restorer)
- scenario: Move a symmetry center, then lock the group or its layer through the scene while the pointer remains down. Cancel the drag. restore calls the guarded scene.setPose and throws, leaving the previewed center and child poses in the scene with no undo step. Angle drags hit the same guard at scene.update. Further pointer movement also tries to preview into the locked group.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts
- size: function
- cause: preview rollback uses guarded writes and drag eligibility is checked only at start
- confidence: sure

## Canceling a center drag can leave a newly inserted child displaced
- where: packages/symmetry/src/frames.ts:66 (restorer)
- scenario: Drag a symmetry center, insert a child into the group during the drag, then move the pointer again and cancel. keepContentsPut rebases the new child on the second move, but restorer recorded only children present at press. It restores the group frame without rebasing the new child into it, moving that child in world space.
- evidence: read
- severity: medium
- size: function
- cause: frame restoration only accounts for press-time membership
- confidence: sure

## A fresh settings object can undo a manual axis edit on rerender
- where: packages/symmetry/src/useSymmetrySession.ts:65 (useSymmetrySession)
- scenario: Pass an inline {kind: 'mirror', angle: 0}, toggle the session on, then turn the active group's axis knob. On the next parent rerender with the same settings values, the new object triggers the effect and writes angle 0 as another undo step. The hook promises a fresh object with the same kind and angle changes nothing.
- evidence: read
- severity: medium
- size: line
- cause: the effect depends on the spec object identity
- confidence: sure

## Replacing the scene can leave the symmetry session reporting a missing group
- where: packages/symmetry/src/useSymmetrySession.ts:55 (useSymmetrySession)
- scenario: Hold a symmetry group and replace the scene with an empty one. The new controller has no active group, but held still reports the old id until the new scene emits a change. The first toggle only clears that stale id and the second turns symmetry on. The session is documented to turn off on replacement.
- evidence: read
- severity: medium
- size: function
- cause: held state survives scene replacement and validation runs only on later scene notifications
- confidence: sure

## A dense wallpaper extent offset diagonally can render no lattice points
- where: packages/symmetry/src/wallpaper.ts:98 (latticePoints)
- scenario: Use a square wallpaper with spacing and rowSpacing 1, angle 0 and extent {x: 5000, y: 5000, width: 2000, height: 2000}. The extent contains over four million lattice points. The index budget cuts both axes at 6024 and the radial filter then drops every candidate because even (5000, 5000) is over 7071 units from the center. The nearest points inside the extent should fill the copy allowance.
- evidence: read
- severity: medium
- size: design
- cause: the origin-centered search radius can end before the extent starts
- confidence: sure

## Baking a scrolled group loses the scroll displacement through a derived envelope
- where: packages/symmetry/src/bake.ts:74 (bakeInBatch)
- scenario: In a composing scene, group two marks inside a symmetry group with the standard union-of-children envelope, then scroll the symmetry group by 100 px and bake it. The scroll snapshot names the envelope alone. keepShown writes the envelope's stored fallback pose, but the envelope still derives its effective pose from the unchanged marks. Both original marks jump by 100 px and their baked copies are carried from the shifted positions.
- evidence: read
- severity: medium
- size: function
- cause: scroll compensation follows direct children instead of nodes held in the removed frame
- confidence: sure

## A baked copy loses its displacement when its pose derives from an external node
- where: packages/symmetry/src/bakeCopies.ts:138 (followCopies)
- scenario: Put a mark inside a repeat group and let it derive its pose from a single mark outside that group, using the external dependency's pose as its own. The live repeat draws the derived mark one step away. After baking, the new mark still derives from the same external dependency and draws on top of the original, since its derived pose wins over the carried stored pose.
- evidence: read
- severity: medium
- size: design
- cause: preservation of external dependency ids does not preserve the instance transform
- confidence: sure

## Baking skips copies on layers with equivalent parallax settings
- where: packages/symmetry/src/bakeCopies.ts:26 (samePlane)
- scenario: Put a symmetry group on a normal layer and its child mark on a higher layer with parallax {pan: 1}. Core defaults zoom to 1, so both layers track the same camera and the live copy can be stored exactly. Bake treats the unequal option objects as different planes, skips the mark and drops its copy.
- evidence: read
- severity: medium
- size: function
- cause: raw option equality substitutes for equivalence of camera behavior
- confidence: sure

## Baking drops repeats drawn by a nested mark with children
- where: packages/symmetry/src/bake.ts:113 (descendantGroups)
- scenario: Add a mark with a child and a copiesFromPose callback under a symmetry group. The renderer reads copiesFromPose on any node that draws children. Baking only expands nested nodes of kind group, and copySubtree omits copiesFromPose. The baked outer instances lose the mark's repeated children.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bakeCopies.ts
- size: design
- cause: the nested copier scan tests node kind instead of whether the node draws copies
- confidence: sure

## A locked saved group can make enabling the symmetry session throw during layout
- where: packages/symmetry/src/useSymmetrySession.ts:65 (useSymmetrySession)
- scenario: Open a document whose first top-level symmetry group is locked and has a horizontal axis, with the app's symmetry preference set to vertical. Toggle the session on. It adopts the locked group and the layout effect tries to change its spec. Scene.update refuses with a lock error, which escapes the effect.
- evidence: read
- severity: medium
- size: function
- cause: reusing a locked group and unconditionally synchronizing its settings
- confidence: sure

## The symmetry guide stays in the camera plane while its copies move with parallax
- where: packages/symmetry/src/guide.ts:96 (projection)
- scenario: Activate a mirror group on a layer with parallax {pan: 0.5} and pan horizontally. The content renderer projects the group through the layer's view, but the guide projects the stored center with the full camera translation. Its mirror line and hit target move twice as far as the axis the copies actually use.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/handleDrag.ts
- size: design
- cause: guide projection and drag coordinates omit the group's layer plane
- confidence: sure

## Creating symmetry under a higher-layer parent fails when the layer is omitted
- where: packages/symmetry/src/controller.ts:149 (create)
- scenario: With two visible unlocked layers, call create({center, parent}) with a parent on the second layer. The controller chooses the first layer as if the node were a root, and scene.add rejects a child below its parent. The ordinary child insertion path can place a child on the parent's layer with no explicit layer.
- evidence: read
- severity: medium
- size: line
- cause: applying the root-layer default to a parented insertion
- confidence: sure

## A copied child can receive the same translation twice when its parent derives from another copied node
- where: packages/symmetry/src/bakeCopies.ts:108 (copySubtree)
- scenario: In a composing scene, make a group derive its frame from a sibling at world x=10, with a child at local x=5. Put both siblings in a repeat with a 100-unit step. The copied group initially derives from the original sibling at x=10, so the child targeting world x=115 is stored at x=105. followCopies then points the group at the copied sibling at x=110, and the child draws at x=215.
- evidence: read
- severity: medium
- size: design
- cause: rebasing into a derived frame before its dependencies are remapped
- confidence: sure

## A collapsed frame can emit a nonfinite guide line and hide its angle control
- where: packages/symmetry/src/guide.ts:111 (projection)
- scenario: Set a horizontal mirror's group frame to scale X to zero and leave Y intact, collapsing the content onto a vertical line. The copy transform falls back to a world horizontal mirror in inFrame. The guide instead gets direction (0, 0), places the angle handle under the center handle, and clipToBox evaluates zero times infinity for its endpoints when the center is on screen.
- evidence: read
- severity: low
- fix: packages/symmetry/src/group.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: inconsistent singular-frame fallbacks in copy and guide geometry
- confidence: sure

## Customizing the returned axis spec can change the preset for other callers
- where: packages/symmetry/src/settings.ts:31 (symmetrySpecFor)
- scenario: Get the vertical spec, assign a custom angle to that mutable result, and use it to create a group. A subsequent symmetrySpecFor('vertical') in another scene returns the custom angle instead of the vertical axis. The function's declared return type permits the assignment.
- evidence: read
- severity: low
- size: line
- cause: exposing mutable shared preset objects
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

<!-- done: 16 findings, files read: 15 -->
