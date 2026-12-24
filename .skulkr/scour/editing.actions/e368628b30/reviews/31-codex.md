## Clone leaves snapping open when a behavior throws during startup
- where: packages/editing/src/actions/clone/action.ts:281 (cloneAction)
- scenario: A host enables snapping and installs a clone behavior whose onStart throws while initializing a drag. Snapping has already begun, but startup never returns the handle containing snap.end(), so the session misses teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap acquisition precedes unguarded behavior startup
- confidence: sure

## Equal-gap distribution can change the layout on a second invocation
- where: packages/editing/src/actions/distribute/plan.ts:66 (gapKeepsOrder)
- scenario: Three horizontal boxes A, B, C start at x=0, 5, 10 with widths 20, 10, 20, and selection order A, C, B. The first pass uses gap -10 and places B at x=10 beside C. The next pass breaks the new tie by selection order and treats B as the last box, moving C to x=5. The planner promises that repeating the distribution leaves the layout in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a zero stride creates an unstable positional tie
- confidence: sure

## A throwing release sample leaves the lasso overlay open
- where: packages/editing/src/actions/lassoSelect/action.ts:176 (lassoSelectAction)
- scenario: Release at a point beyond the last sampled move and let a lasso behavior's onMove throw on that final sample. Execution skips endLasso, so a retained handle still returns the open overlay and the behaviors get onSettled(false) without onCancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final sampling precedes unguarded close and cancellation
- confidence: sure

## Hook alignment resolves deleted key nodes as though they still existed
- where: packages/editing/src/actions/align/align.ts:142 (useAlign)
- scenario: Keep a key object's id and delete that object before invoking align with { node: key }. The hook always asks the adapter for its pose, which may throw for a deleted node, despite the reference contract requiring a no-op for an absent key. The action path checks node existence first.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: hook adapter lacks a missing-node answer for reference lookup
- confidence: sure

## Custom Cut and Delete pass different operands to the same commit hook
- where: packages/editing/src/actions/clipboard/action.ts:71 (createClipboardCutAction)
- scenario: A host supplies the same custom commit to Cut and Delete and its operands include a page and a content node. Both gates admit the content selection. Delete calls the hook with both ids, whereas Cut calls it with only the content id, contradicting the stated shared commit contract.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/delete/delete.ts
- size: line
- cause: page filtering applies on only one custom commit path
- confidence: sure

## Boolean grouping includes page structure from custom operands
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:31 (booleanGroupOps)
- scenario: A host supplies both the page and two of its shapes to Make Boolean Group. The content gate counts the shapes, but rootsAmong receives the unfiltered ids and collapses the two shapes under the page, so the command declines instead of grouping the two content nodes. A same-layer page and unrelated content can also make the planner emit a reparent for the page itself.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root reduction runs before page structure is excluded
- confidence: sure

## Rotation measures its union pivot from only the nodes that can rotate
- where: packages/editing/src/actions/rotate/session.ts:158 (captureTurn)
- scenario: Select a rotatable rectangle alongside a custom shape whose descriptor reports supportsRotation false. The pointer angle and the rectangle's orbit are measured from the rectangle's center alone, even though the rotation chrome is on the combined selection. The unsupported shape should stay put while still contributing to the selection box the handle rotates around.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotation eligibility filters the pivot bounds as well as the writes
- confidence: sure

## Transform Again replays a clone's edited-plane delta as a stored-world delta
- where: packages/editing/src/actions/clone/action.ts:181 (placedOffset)
- scenario: Alt-drag an ordinary rectangle on a layer with a different scale from the layer being edited, as part of a mixed-layer selection. The clone maps the drag delta into each layer before landing the copy. The repeat record keeps the edited-plane numbers, and Duplicate passes them straight to storedDelta as world numbers. Rect translation uses the numeric delta rather than the lead, so a repeated copy can move a different distance from the original clone.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: repeat data drops the coordinate frame of the displacement
- confidence: sure

## A straight two-sample lasso misses crossed shapes on the polygon path
- where: packages/editing/src/actions/lassoSelect/action.ts:37 (hitTestPolygon)
- scenario: Drag a straight horizontal line across a rectangle, with one accepted move sample and release at that point. The two distinct vertices pass isTinyLasso, whose contract says a flat lasso crosses shapes along it. The built-in polygon hit test returns no hits with two vertices, while a dep providing only the area hit test tests the line's bounds.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
- size: function
- cause: lasso validity threshold disagrees with polygon hit-test threshold
- confidence: sure

## Files read

packages/editing/src/actions/align/action.tsx
packages/editing/src/actions/align/align.ts
packages/editing/src/actions/align/index.ts
packages/editing/src/actions/clipboard/action.ts
packages/editing/src/actions/clone/action.ts
packages/editing/src/actions/clone/behaviors.ts
packages/editing/src/actions/delete/delete.ts
packages/editing/src/actions/derivedBox.ts
packages/editing/src/actions/distribute/action.tsx
packages/editing/src/actions/distribute/distribute.ts
packages/editing/src/actions/distribute/index.ts
packages/editing/src/actions/distribute/plan.ts
packages/editing/src/actions/endRun.ts
packages/editing/src/actions/flip/action.ts
packages/editing/src/actions/flip/helpers.ts
packages/editing/src/actions/group/enterGroup.ts
packages/editing/src/actions/lassoSelect/action.ts
packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
packages/editing/src/actions/lassoSelect/index.ts
packages/editing/src/actions/lassoSelect/options.ts
packages/editing/src/actions/lockedWrites.ts
packages/editing/src/actions/pathfinder/action.tsx
packages/editing/src/actions/pathfinder/booleanGroupAction.ts
packages/editing/src/actions/pathfinder/keymap.ts
packages/editing/src/actions/reorder/reorder.ts
packages/editing/src/actions/rotate/action.ts
packages/editing/src/actions/rotate/commit.ts
packages/editing/src/actions/rotate/frame.ts
packages/editing/src/actions/rotate/replay.ts
packages/editing/src/actions/rotate/session.ts
packages/editing/src/actions/select/areaSelect.ts
packages/editing/src/actions/select/clearSelection.ts
packages/editing/src/actions/swap/action.ts
packages/editing/src/actions/swap/swapOps.ts
packages/editing/src/actions/transformAgain/action.ts
packages/editing/src/actions/transformAgain/transformSelection.ts

<!-- done: 9 findings, files read: 36 -->
