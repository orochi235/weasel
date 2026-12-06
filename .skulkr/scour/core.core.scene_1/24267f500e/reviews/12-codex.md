## A child that leaves and rejoins during one edit keeps its original arrival position
- where: packages/core/src/core/scene/arrivalWindow.ts:180 (noteDeparture)
- scenario: In one batch, add A to a container, move A out, add B to the container, then move A back in. The handler receives [A, B] even though the arrivals that survived the batch occurred in the order [B, A]. A handler that assigns slots in arrival order places them in the wrong slots.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending arrival survives departure
- confidence: sure

## A nested edit in a scene change subscriber can erase the outer reflow report
- where: packages/core/src/core/scene/arrivalWindow.ts:112 (open)
- scenario: An applyBatch moves a child and its arrival handler writes a layout pose. A scene change subscriber responds by making a second applyBatch, such as updating a document value. The first batch's notification runs inside the run callback, before runEdit calls emitReflow. The second batch opens its window and clears reflowDue, so onReflow never gets the first batch's layout move.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: pending reports share one slot across edits
- confidence: sure

## An old remover can uninstall a newer registration of the same arrival handler
- where: packages/core/src/core/scene/arrivalWindow.ts:166 (setHandler)
- scenario: Install a stable handler, remove it, and install the same callback again. Calling the first remover again clears the current installation, so a subsequent drop bypasses the current handler. The first remover should only affect its own installation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handler identity used as registration identity
- confidence: sure

## A closed arrival window retains its last batch's container and child IDs
- where: packages/core/src/core/scene/arrivalWindow.ts:147 (abandon)
- scenario: Load thousands of children across containers in one batch on a scene with no handler, then leave it idle. settle returns before clearing the departure map or changed set, and abandon only clears arrivals and reflowDue. After either a large edit or a refusal, the closed scene can keep stale tracking collections until a later window opens. Closing should release the window's tracking state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete window teardown
- confidence: sure

## Nested path reads across scenes can produce a false dependency cycle
- where: packages/core/src/core/scene/derivedPath.ts:68 (resolveDerivedPath)
- scenario: Two scenes loaded from the same template contain equivalent IDs. A custom path derivation in one scene looks up the derived path of the corresponding node in the other scene, whose derivation reads only its own ordinary source nodes. The second lookup returns null despite there being no cycle, because the guard shares a single ID set across every scene. The two distinct nodes should each resolve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursion guard uses scene-local IDs globally
- confidence: sure

## A second read of dependency children can forget inputs used by the derivation
- where: packages/core/src/core/scene/depMemo.ts:80 (RecordedDep.children)
- scenario: A custom derivation reads dep.children to get a child's path, then reads dep.children again to get the child count. The second read replaces the record and forgets the first path read. If that child's path changes through its own dependencies while its node, data, layer and pose stay the same, and no edit push reaches the reader, the reader serves the old result. Both reads should contribute to the memo's freshness check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeated child access replaces the read record
- confidence: sure

## A singular dependency path is transformed twice along its surviving axis
- where: packages/core/src/core/scene/depFrame.ts:69 (carryDepPath)
- scenario: A derived node inside a translated group has a pose scaled to zero on X and by two on Y. Its dependency path is already painted with that scale. A root-level derivation reading that path gets it shifted into the root frame and scaled on Y again, because the inverse of the source frame is null and the forward frame is still applied. Changing the reader frame should preserve the dependency's depicted length.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts
- size: design
- cause: frame change reconstructed through a singular node transform
- confidence: sure

## Combining an even-odd part with an open stroke drops the stroke from the aggregate path
- where: packages/core/src/core/scene/derivedParts.ts:69 (concatPaths)
- scenario: Return one even-odd donut and one open stroked polyline with openFill false from pathFromParts. The painter can still draw both from the stored part metadata, but the returned path drops the polyline because pathUnion only carries filled areas. A reader using the aggregate for bounds can miss the visible stroke entirely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill union discards open outlines
- confidence: sure

## Edit-pass ops that write outside the scene are lost on undo
- where: packages/core/src/core/scene/editPass.ts:131 (run)
- scenario: An edit pass returns an invertible custom op that increments an external model value without calling a scene mutator. Make a scene edit, then undo it. The counter stays incremented because run applies the op directly, and the edit pass's wrapper only inverts to NOOP. The pass op should join the same undo entry as the edit that triggered it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: pass execution bypasses external op recording
- confidence: sure

## The child-frame lookup uses an envelope's pose as a frame
- where: packages/core/src/core/scene/composeFrame.ts:116 (composeChildFrame)
- scenario: An insert targets a root-level bounds-derived container whose envelope starts at x=100. siteIn asks composeChildFrame for the frame of the container's children and subtracts the envelope's x from the intended world x. composeWorldPose skips that envelope when the new child is displayed, so an insert at x=130 appears at x=30. The child-frame lookup must account for the nearest actual frame, including the root case.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/insertSite.ts
- size: function
- cause: frame lookup starts from the envelope pose
- confidence: sure

## Layout carrying skips descendants whose poses are absolute
- where: packages/core/src/core/scene/carryDescendants.ts:52 (carriedDescendants)
- scenario: A layout on an absolute-pose scene moves a nested container to a new slot. Its ordinary child has its own world pose and does not move with the container. The helper sees that the container is in the traversed subtree and assumes its frame carried the child, so it writes nothing. The child should translate with the container for this layout move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame ancestry checked under identity composition
- confidence: sure

## The dependent lookup includes nodes with no dependency on the edited node
- where: packages/core/src/core/scene/dependents.ts:17 (sceneDependentsOf)
- scenario: A derives from edited path P, and an ordinary decoration B sits inside A. A path-edit extension asks for P's dependents and gets both A and B, although B has no dependency declaration. The removal closure includes B because deleting A deletes its subtree. The dependency lookup should return A and any actual transitive dependents.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: deletion reachability used for dependency reachability
- confidence: sure

## A subtract group drops its sole open operand
- where: packages/core/src/core/scene/booleanOfChildren.ts:59 (booleanOfChildren)
- scenario: A subtract group has one open stroked path with openFill false, either initially or after hiding its front operand. With nothing to subtract, the backmost outline should remain. The special case sends it through pathUnion, which discards the open outline, while the other Boolean modes pass the sole operand through.
- evidence: read
- severity: low
- fix:
- size: line
- cause: single-operand subtraction bypasses identity case
- confidence: sure

## A caught, rolled-back op still appears in the edit-pass summary
- where: packages/core/src/core/scene/editPass.ts:158 (note)
- scenario: Inside scene.batch, call applyBatch with an add followed by an op that throws. Catch the inner error and continue the outer batch. recorder.join rolls back the add and truncates the history ops, but the edit pass still gets the deleted ID in summary.added. A pass that reads the newly added node can now fail an otherwise valid outer edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: summary mutations lack a rollback checkpoint
- confidence: sure

## Adapter binding snapshots serializable args before a deferred op computes them
- where: packages/core/src/core/scene/boundOps.ts:14 (bindOpToAdapter)
- scenario: A registered external op writes to an external model and exposes args via a getter. Its apply computes and replaces the args object with the values needed for replay. The scene binds it before running applyBatch and persists the original args, so a restored history replays the pre-computation state. The binding should expose the op's final args when history serializes it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: eager copy of a dynamic op field
- confidence: sure

## A large nested atomic edit can roll back after all mutations succeed
- where: packages/core/src/core/scene/appliedLog.ts:54 (atomically)
- scenario: A scene batch contains an untracked import that performs hundreds of thousands of registered scene writes in its own atomic scope. Merging the successfully applied inner log into the outer log spreads one argument per write into push. On engines with a lower call argument limit this throws RangeError and rolls back the import. Combining the logs should work for the same number of edits the scene can apply.
- evidence: read
- severity: low
- fix:
- size: line
- cause: variadic append of an unbounded log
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
