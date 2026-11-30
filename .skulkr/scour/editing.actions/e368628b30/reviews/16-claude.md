# editing.actions — blind review findings

## Clone reports a behavior's empty answer as committed, so Transform Again's record is forgotten and behaviors are told the drag landed
- where: packages/editing/src/actions/clone/action.ts:159 (commitClone)
- scenario: a clone behavior claims the end and answers `[]` (claimed, nothing to apply — e.g. a snap-back that refuses the drop). `commitClone` returns `{ committed: true, repeat: null }` though nothing reached the document; `onEnd` then calls `forgetTransform(scene)`, wiping the last recorded transform, and `runBehaviorSettled(..., true)` tells every behavior the clone committed. Its own doc says it "says whether anything was committed"; it should answer `committed: false` for an empty batch.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: empty ops treated as a commit
- confidence: likely

## Flip's data-geometry mirror is probed with a unit step, which degrades and then drops nodes far from the origin
- where: packages/editing/src/actions/flip/action.ts:37 (localMirror)
- scenario: the frame's world-to-local map is read from `at(cx + 1, cy)` / `at(cx, cy + 1)` against `at(cx, cy)`. Far from the origin the `+1` is lost to rounding: when the ulp at `cx` is about 0.125 (|cx| ≈ 1e15) the columns of `toLocal` are off by up to ±12%, so the data-held geometry is mirrored through a skewed affine while the pose flips correctly. Past 2^53, `cx + 1 === cx`, `toLocal` is singular, `localMirror` returns null and the node is skipped (`continue`), so the flip leaves it out with no notice. A step scaled to |cx| (or probing about the frame's own origin) keeps it exact.
- evidence: read
- severity: low
- size: function
- cause: fixed unit probe step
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

<!-- done: 2 findings, files read: 35 -->
