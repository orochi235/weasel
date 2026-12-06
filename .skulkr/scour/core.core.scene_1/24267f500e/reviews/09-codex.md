## Children that leave and rejoin retain an obsolete arrival position
- where: packages/core/src/core/scene/arrivalWindow.ts:176 (noteDeparture)
- scenario: In one batch, move A into a container, move B into it, then move A out and back in. The handler sees [A, B] even though the arrivals that survived the edit happened in order [B, A]. An arrival-order layout can put the children in the wrong slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure leaves a canceled arrival in its original list position
- confidence: sure

## A child-frame lookup treats an envelope's pose as its children's frame
- where: packages/core/src/core/scene/composeFrame.ts:116 (composeChildFrame)
- scenario: An envelope at local x=40 sits under a frame at x=100. Looking up the envelope's child frame returns x=140, although composing any of its children skips the envelope and uses x=100. A caller placing a child using that frame adds an erroneous offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lookup composes the envelope itself without resolving the nearest frame
- confidence: sure

## A nested edit from a scene subscriber can erase the original reflow notification
- where: packages/core/src/core/scene/arrivalWindow.ts:112 (open)
- scenario: An applyBatch edit settles a container and writes child poses. Its deferred scene notification calls a subscriber that makes another applyBatch edit before runEdit calls emitReflow. The second edit opens a new window and clears the first edit's reflowDue, so onReflow never receives the original moves.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: pending reflow uses a shared slot after its window closes
- confidence: sure

## Edit-pass ops that write outside the scene are lost from undo
- where: packages/core/src/core/scene/editPass.ts:131 (createEditPasses.run)
- scenario: A pass returns an invertible op that updates external adapter state and makes no scene writes. The edit applies it, but a scene batch only records the scene writes, and an op-driven edit captures those writes or retains the editPass placeholder with a no-op inverse. Undo leaves the external state changed and redo does not reapply the op.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: pass ops are applied directly without retaining their inverses
- confidence: sure

## An explicit dependent's ordinary children are reported as derivations
- where: packages/core/src/core/scene/dependents.ts:17 (sceneDependentsOf)
- scenario: B derives from A, and B contains C, which has no dependencies. Asking for A's dependents returns C as well as B because the removal closure expands B's subtree and the final filter only excludes A's subtree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: deletion cascade substitutes for dependency reachability
- confidence: sure

## Nested path derivations in different scenes collide on a shared node ID
- where: packages/core/src/core/scene/derivedPath.ts:68 (resolveDerivedPath)
- scenario: Open two scenes from the same saved document, and derive a path in one by reading the corresponding node's path in the other. Both nodes have the same ID. The second read returns null as though a dependency cycle had occurred, although it is a separate acyclic graph.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/effectivePose.ts
- size: function
- cause: module-global cycle guard keys on node IDs alone
- confidence: sure

## A live history edit cannot apply its layout poses without a caller adapter
- where: packages/core/src/core/scene/arrivalWindow.ts:157 (withArrivalOps)
- scenario: Call scene.history.apply with an op that closes over scene.add and inserts a child into a layout that returns a pose write. The insert succeeds initially, but the appended arrange op reads setLayoutPose on the history engine's undefined adapter and aborts the edit. An applyBatch edit with a scene adapter can perform the same layout.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: scene-owned settle op uses the caller's optional adapter
- confidence: sure

## Installing the same arrival callback twice lets the old disposer remove the new installation
- where: packages/core/src/core/scene/arrivalWindow.ts:166 (setHandler)
- scenario: Install callback H, install H again, then invoke the disposer from the first installation. The second installation stops receiving edits even though the public contract says a disposer does nothing after its installation is replaced.
- evidence: read
- severity: low
- fix:
- size: function
- cause: removal compares callback identity instead of installation identity
- confidence: sure

## A large successful nested edit can throw while merging its rollback log
- where: packages/core/src/core/scene/appliedLog.ts:54 (atomically)
- scenario: Import several hundred thousand nodes using scene.untracked inside a scene.batch. Once all adds finish, outer.push(...log) spreads every log record into call arguments, exceeding the engine's argument limit and causing a RangeError and rollback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded spread into a function call
- confidence: sure

## A boolean group with one multipart operand can paint in the operand's colors
- where: packages/core/src/core/scene/booleanOfChildren.ts:59 (booleanOfChildren)
- scenario: An unrotated union group with a blue fill has one visible unrotated child whose derived path has explicitly red painted parts. The single-operand shortcut returns that path by identity, so the derived painter finds the child's red parts and uses them instead of the boolean group's fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: single-operand shortcut preserves per-part paint metadata
- confidence: sure

## An even-odd part makes an unrelated open stroke disappear from a multipart outline
- where: packages/core/src/core/scene/derivedParts.ts:69 (concatPaths)
- scenario: A derivation combines an even-odd donut and a distant open, stroke-only line whose path has openFill disabled. The painter still paints the line from the parts, but the compound path handed to bounds and other geometry readers lacks that line because the fill union discards it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill union substitutes for outline concatenation
- confidence: sure

## Rebasing a singular dependency's path applies its surviving scale twice
- where: packages/core/src/core/scene/depFrame.ts:73 (carryDepPath)
- scenario: A dependency has transform [0, 0, 0, 2], and a reader in another frame rebases its already-painted path by a translation. The source frame has no inverse, so the code keeps the already-scaled coordinates and multiplies them by the target pose's scale of 2 again. The resulting path has twice the expected extent along the surviving axis.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/effectivePose.ts
- size: design
- cause: rebase reconstructs a frame change by inverting the dependency's own transform
- confidence: sure

## Layout moves leave ordinary descendants behind under identity composition
- where: packages/core/src/core/scene/carryDescendants.ts:52 (carriedDescendants)
- scenario: A layout shifts a group with a normal child in an absolute-pose scene. The carry helper sees the group as a structural frame and skips the child, but identity composition makes the child's stored pose absolute, so the child remains at its previous world position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: carry test ignores the composition's identity closure
- confidence: sure

## A second read of a dependency's children erases earlier child-path reads
- where: packages/core/src/core/scene/depMemo.ts:80 (RecordedDep.children)
- scenario: A custom derivation reads dep.children[0].path and later reads dep.children.length. The second access replaces the child record, losing the first path read. On a subsequent lookup with a changed child path and unchanged node, pose, and data, the memo still matches and returns the old derivation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: each child accessor resets its dependency record
- confidence: sure

## Edit passes receive node removals rolled back by a failed nested applyBatch
- where: packages/core/src/core/scene/editPass.ts:158 (note)
- scenario: Inside scene.batch, run applyBatch with one op that removes a node and a later op that throws. Catch the failure and complete the enclosing batch with a valid edit. Recorder.join restores the removed node, but the pass still sees its ID in removed and can apply cleanup for a deletion that never landed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: edit summaries have no rollback checkpoint
- confidence: sure

## Binding an op snapshots its arguments before the op decides what to write
- where: packages/core/src/core/scene/boundOps.ts:14 (bindOpToAdapter)
- scenario: Pass an external op to scene.applyBatch that sets an external value, choosing its concrete before and after values on first apply and exposing them through an args getter. Live undo can use its inverse, but the serialized entry retains the getter result from before apply and cannot reconstruct the actual write after reload.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adapter wrappers eagerly copy replay metadata
- confidence: sure

## Files read

packages/core/src/core/scene/NodeProperties.ts
packages/core/src/core/scene/NodeRouting.ts
packages/core/src/core/scene/annotation.ts
packages/core/src/core/scene/anyScene.ts
packages/core/src/core/scene/appliedLog.ts
packages/core/src/core/scene/arrivalTypes.ts
packages/core/src/core/scene/arrivalWindow.ts
packages/core/src/core/scene/arrivals.ts
packages/core/src/core/scene/booleanGroup.ts
packages/core/src/core/scene/booleanOfChildren.ts
packages/core/src/core/scene/boundOps.ts
packages/core/src/core/scene/carryDescendants.ts
packages/core/src/core/scene/clipNothing.ts
packages/core/src/core/scene/composeFrame.ts
packages/core/src/core/scene/composePose.ts
packages/core/src/core/scene/declaredFieldSetters.ts
packages/core/src/core/scene/depFrame.ts
packages/core/src/core/scene/depMemo.ts
packages/core/src/core/scene/dependents.ts
packages/core/src/core/scene/derivedParts.ts
packages/core/src/core/scene/derivedPath.ts
packages/core/src/core/scene/docValues.ts
packages/core/src/core/scene/documentOf.ts
packages/core/src/core/scene/editMode.ts
packages/core/src/core/scene/editPass.ts

<!-- done: 16 findings, files read: 25 -->
