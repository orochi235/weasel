## A lasso drag that reports only one move reads as a click and clears the selection
- where: packages/editing/src/actions/lassoSelect/action.ts:195 (endLasso), with packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:20 (isTinyLasso)
- scenario: press, one pointermove far away (a fast flick, coalesced events on a loaded page, or a synthetic drag), release. `vertices` is `[press, move]` — `onEnd` never appends the release point (`currentX/Y`, which the overlay draws as the close-line) — so `isTinyLasso` (fewer than three vertices) is true and the selection is cleared (or kept with Shift), though the pointer swept a large area. The doc comment's premise "fewer than three vertices, so the pointer never moved two vertex spacings" does not hold, since a vertex is added per move event, not per spacing travelled. More generally the committed polygon drops the closing segment to the current pointer that the overlay showed. Should: decide "tiny" by the polygon's extent against the spacing tolerance (or append the current pointer before testing).
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/action.ts, packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
- size: function
- cause: click test counts vertices, not extent; release point never added
- confidence: likely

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

<!-- done: 1 findings, files read: 35 -->
