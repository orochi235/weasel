## Make Boolean Group acts on raw operands, so a selected page is reparented under the boolean group
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:105 (makeBooleanGroupAction run/enabled; booleanGroupOps)
- scenario: operands = [pageP, rectX, rectY] with the two rects as roots on the pasteboard on the same layer as the page (a caller's selection api may hold page structure; `withoutPageStructure`'s own doc says so). `enabled` passes `requiresContent(2)`, then `rootsAmong(scene, operands)` keeps the page, `booleanGroupOps` makes it an operand and emits `reparent(pageP → group)` plus a `setPose` on it. The page ends up inside a boolean group. Every other selection command here (align, distribute, flip, rotate, delete, transformAgain) strips page structure first; this should read `operandContent(deps)`. Also, [page, its two children]: `requiresContent(2)` says yes, but `rootsAmong` collapses to [page], so it answers SelectionRequired for a selection holding two shapes.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: operands not filtered by withoutPageStructure
- confidence: likely

## Reorder acts on raw operands, so a selected page is restacked outside the page API
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection; reorderPlan via reorderEnabled)
- scenario: operands include a page (or the page run) alongside content; Cmd+] builds `ops.reorder` over every id, moving the page among its siblings (the page order) as a plain child-order write. Delete skips page structure ("pages are removed through the page API"), and the other scene commands filter with `withoutPageStructure`; reorder neither filters in `reorderPlan` nor in `reorderSelection`, so the enabled answer and the op both count the page.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: operands not filtered by withoutPageStructure
- confidence: likely

## Alt-drag clone copies page structure in the selection
- where: packages/editing/src/actions/clone/action.ts:181 (cloneAction start)
- scenario: operands = [pageP, rect]; Alt-drag on the rect. `ids = selection.get()` is not filtered, so `translateTargets`/`rootsAmong` include the page, `copyOps` (via `copiedRoots`, which does not filter either) inserts a copy of the page with its whole subtree, and the copy is selected. Duplicate-like commands should copy content only, as `requiresContent` in Transform Again assumes.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: operands not filtered by withoutPageStructure
- confidence: likely

## Transform Again's duplicate replay gates on content but copies the unfiltered selection
- where: packages/editing/src/actions/transformAgain/action.ts:33 (replay)
- scenario: operands = [pageP, rect], nothing recorded (or last was a duplicate). `canRepeat` checks `requiresContent(1)` (page structure excluded), but `replay` hands off to `duplicateSelection(deps, …)`, which reads `deps.operands.get()` raw and copies the page too; the transform branch right below uses `operandContent(deps)`. The two branches answer "what does the repeat act on" differently.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/transformAgain/action.ts, packages/editing/src/actions/edit/duplicate.ts
- size: line
- cause: duplicate path skips withoutPageStructure
- confidence: likely

## selectFromLasso aborts the whole lasso when its adapter has no getSelection, instead of passing to the next behavior
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)
- scenario: a host's gesture adapter without `getSelection` (only hit tests) composes `selectFromLasso` with another behavior. `onEnd` returns `null`, which under first-non-undefined-wins aborts the gesture, so the later behavior and the action's default commit never run. The same function returns `undefined` ("leaves a real lasso to the next behavior") when it cannot hit-test; a missing selection read is the same "can't do this" case and should also return `undefined`.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: null vs undefined in behavior end protocol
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

<!-- done: 5 findings, files read: 35 -->
