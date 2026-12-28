## Baking a pose callback clip leaves the copied clip at the original position
- where: packages/symmetry/src/bakeCopies.ts:77 (addInstance)
- scenario: Give a symmetry group at x=0 a clipFromPose that returns the fixed world rectangle x=10..30, and a mark inside it at x=15..20. Live vertical mirroring transforms the clip and mark together. After baking, the copied mark at negative x is clipped out because the baked instance runs the same callback, which still returns the positive-x rectangle. A baked instance should clip to the carried live clip. The same callback reuse occurs for clipped descendants in copySubtree.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bake.ts
- size: design
- cause: pose callback reused in place of transformed clip geometry
- confidence: sure

## Baking a scrolled group moves the originals under envelope children
- where: packages/symmetry/src/bake.ts:74 (bakeInBatch)
- scenario: In a framed scene put an ordinary envelope group with dependsOn 'children' and unionOfChildren under a symmetry group, with a rectangle inside that envelope. Scroll the symmetry group 20 px and bake. keepContentsPut first preserves the rectangle's unscrolled document pose, then keepShown tries to fold in the scroll by setting only the envelope's stored pose. Its derived pose still comes from the rectangle and it defines no child frame. The rectangle shifts by 20 px instead of staying at its pre-bake shown position.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bakeCopies.ts
- size: function
- cause: scroll compensation stops at immediate children
- confidence: sure

## Baked copies derived from outside the group jump back to their original geometry
- where: packages/symmetry/src/bakeCopies.ts:138 (followCopies)
- scenario: In a scene with absolute poses, put a mark inside a mirror group whose derivePose returns the pose of a mark outside that group via an id-list dependency. Live, the renderer mirrors the derived geometry. Bake writes a mirrored fallback and leaves the dependency and derivePose intact, so the real copy resolves to the outside source's unmirrored pose and overlaps the original.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live external derivation overrides the carried pose
- confidence: sure

## Changing the center resets the size of a resized or clipped symmetry group
- where: packages/symmetry/src/controller.ts:129 (createSymmetry write)
- scenario: Give a symmetry group a 100×80 pose and a clip based on that box. Read its center and write back the same center through update, or drag the center handle. The controller replaces width and height with zero, changing or collapsing the clip even for the write of the unchanged center. The center edit should translate the existing box with its size intact.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: center editing uses the zero-size constructor
- confidence: sure

## Replacing the scene retains a held group when its ID is reused
- where: packages/symmetry/src/useSymmetrySession.ts:52 (useSymmetrySession)
- scenario: Render the hook over a scene, hold symmetry group g, then replace the scene prop with a separate loaded scene that also has a symmetry group g. The state still holds g and the layout effect activates it on the replacement controller, potentially updating the loaded group's spec. The session contract turns off on scene replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held state is keyed only by node ID
- confidence: sure

## Turning symmetry on can throw when the saved group is locked
- where: packages/symmetry/src/useSymmetrySession.ts:64 (useSymmetrySession)
- scenario: Open a scene containing a locked top-level horizontal symmetry group with the Draw axis preference set to vertical, then toggle symmetry. The hook picks the locked group and attempts controller.update in a layout effect to change its angle. The scene rejects the edit by throwing. Session activation should handle the locked group without an uncaught edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: session spec synchronization ignores scene locks
- confidence: sure

## Mutating one axis spec changes every later lookup of that axis
- where: packages/symmetry/src/settings.ts:31 (symmetrySpecFor)
- scenario: A canvas reads symmetrySpecFor('vertical') and assigns Math.PI / 4 to the returned object's angle to seed a custom group. The assignment typechecks, and a later call from another canvas receives the same changed object, so the vertical setting no longer mirrors vertically.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mutable preset objects escape the lookup
- confidence: sure

## Equivalent parallax settings make a bake drop visible copies
- where: packages/symmetry/src/bakeCopies.ts:28 (samePlane)
- scenario: Put a symmetry group on a normal layer and a child on a higher layer with parallax { pan: 1 }. The layer follows the camera exactly because zoom defaults to 1, so its live mirror can be stored and stay in place at every camera position. The bake compares undefined to the options object, skips the child, and loses its mirror. The same issue occurs for scalar factors versus equivalent per-axis factors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: option object equality substitutes for plane equivalence
- confidence: sure

## Skipping a different-plane container also drops its same-plane descendants
- where: packages/symmetry/src/bakeCopies.ts:100 (copySubtree)
- scenario: On three layers in ascending order, put the symmetry group on a normal layer, an unclipped plain group inside it on a parallax layer, and a mark inside that on another normal layer. The renderer mirrors the mark in the same plane as the symmetry group. Baking skips the intermediate group and never visits the mark, so it loses a copy that could have been stored permanently.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: copy eligibility prunes the entire subtree
- confidence: sure

## Locking a symmetry group mid-drag prevents cancel from restoring the preview
- where: packages/symmetry/src/frames.ts:77 (restorer restore)
- scenario: Move the angle knob to preview a new angle, lock the group or its layer while the drag is live, then cancel. The restorer calls scene.update without lifting the lock, so cancel throws and the previewed angle remains. A following pointer move can also throw because the action checks the lock only on start. Restoration should preserve the lock and remove the preview.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts
- size: function
- cause: lock handling covers press but omits preview and rollback
- confidence: sure

## Canceling a center drag displaces shapes added during the drag
- where: packages/symmetry/src/frames.ts:66 (restorer)
- scenario: In a framed scene start a center drag at x=0 and preview it at x=20. Insert a child at world x=100 into the active group, then cancel. Cancel resets the group frame to x=0 and restores only descendants captured at press, so the new child moves from x=100 to x=80. Cancel should undo the preview while preserving the intervening insertion at its shown location.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback captures a fixed list of descendants at press
- confidence: sure

## The symmetry guide follows the camera at a different rate from its group
- where: packages/symmetry/src/guide.ts:96 (projection)
- scenario: Create a symmetry group on a layer with pan 0.5, leave its guide active, and pan the camera horizontally. The renderer uses the parallax view for the group's marks and copies. The guide projects the group's plane coordinates through the outer view, so the mirror line and its interactive handles drift away from the real axis and center.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/handleDrag.ts
- size: design
- cause: group plane omitted from guide projection and drag coordinates
- confidence: sure

## A collapsed axis can put a nonfinite line into the guide and hide the angle handle
- where: packages/symmetry/src/guide.ts:108 (projection dir)
- scenario: Give a horizontal mirror group a frame that collapses x, such as [0, 0, 0, 1], with the center on the canvas. The copy code falls back to an ordinary horizontal reflection when it cannot invert the frame. The guide instead projects a zero direction, feeds it to clipToBox, where both bounds stay infinite and the resulting points contain NaN, and places the angle knob at the center where the center handle wins the hit. The guide and drag need the same fallback frame as the copies.
- evidence: read
- severity: low
- fix: packages/symmetry/src/group.ts, packages/symmetry/src/handleDrag.ts
- size: function
- cause: guide projects a singular frame that the copies discard
- confidence: sure

## Carrying a pose can erase a field the return type promises
- where: packages/symmetry/src/carry.ts:44 (carryPose)
- scenario: Pass an ordinary box literal with rotation: 0 and an identity or translation affine. The generic return type promises a required numeric rotation, so reading result.rotation.toFixed() typechecks. The returned object has no rotation property because the identity-linear branch strips it and returns early.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic subtype returned after removing frame fields
- confidence: sure

## The wallpaper search can exhaust its index budget before filling the copy limit
- where: packages/symmetry/src/wallpaper.ts:98 (latticePoints)
- scenario: Start a wallpaper with the default extent and 120 px step and row spacings. Drag the row nearly parallel to the step, to 0.05° with snapping suspended. The budget bounds both indices to roughly ±512 and the resulting radius is about 54 px. Only points with i = -j land inside that circle, leaving about 1,025 points. The extent contains over 4,097 points even along i = -j alone, so about three quarters of the promised nearest points disappear before the lattice collapses.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: rectangular index budget limits the search radius before enough points are found
- confidence: sure

## An equivalent spec prop can undo a manual angle edit on rerender
- where: packages/symmetry/src/useSymmetrySession.ts:66 (useSymmetrySession)
- scenario: A consumer passes an inline { kind: 'mirror', angle: Math.PI / 2 } on every render. While symmetry is on, turn the angle knob, then trigger an unrelated parent rerender. The layout effect runs again because the prop's identity changed, resets the group's edited angle to vertical and records an undo step. A fresh prop with the same kind and angle is documented to make no change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spec synchronization keyed on object identity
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
