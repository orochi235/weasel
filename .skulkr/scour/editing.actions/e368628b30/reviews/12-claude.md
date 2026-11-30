## Pathfinder actions answer enabled and run with a locked operand, unlike every other command that removes or rewrites nodes
- where: packages/editing/src/actions/pathfinder/action.tsx:91 (makePathfinderAction enabled / run)
- scenario: select two overlapping shapes, lock one, press Unite (or hold Alt+P, U). `enabled` checks only the operand count and answers `true`; `run` calls `applyBooleanOp`, which replaces (removes) both operands. Nothing in `packages/editing/src/booleans` reads `isLocked`, so either the scene's lock guard throws partway through the batch, or the locked operand is consumed. Under the 2026-11-09 ruling (docs/unruled.md:407) a command that would remove or rewrite a locked node is disabled with `ActionDisabledReason.Locked`, as Make Boolean Group in the next file already is (`booleanGroupOps(...).locked`).
- evidence: read (action.tsx; grep found no lock check under packages/editing/src/booleans)
- severity: medium
- fix: packages/editing/src/actions/pathfinder/action.tsx, packages/editing/src/booleans (operand lock check)
- size: function
- cause: missing lock gate
- confidence: likely

## Make Boolean Group reads the raw operands, so a page in the selection swallows the shapes or becomes an operand
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:84 (makeBooleanGroupAction run / enabled), :34 (booleanGroupOps)
- scenario: the selection holds a page and two shapes on it (selection apis may hold page structure; `withoutPageStructure` exists for that). `requiresContent(2)` passes because it counts content without the page, but `booleanGroupOps(scene, operands.get())` runs `rootsAmong` over the unfiltered ids: the page is an ancestor of both shapes, so the roots are just the page → `rootsAmong(...).length < 2` → `SelectionRequired`, though two shapes are selected. With a page and shapes not on it, the page is an operand and would be reparented under the boolean group, or the layer test returns `NotApplicable`. Align, Distribute, Flip, Rotate, Swap, Delete and Transform Again all strip page structure first (`withoutPageStructure` / `operandContent`).
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts (use `operandContent(deps)` in run and enabled)
- size: line
- cause: page structure not filtered
- confidence: likely

## Reorder moves a selected page among the scene roots, bypassing the page API
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :55 (reorderPlan), :82 (reorderEnabled)
- scenario: a page (or the page run) is in the selection and the user presses Cmd+] / Cmd+[. `reorderSelection` takes `selection.get()` whole, `reorderPlan` sees a root order change and answers `'moves'`, and `ops.reorder` rewrites the roots' child order with the page in it. Delete documents that pages are removed only through the page API (delete.ts:52) and every transform strips page structure; reorder is the one edit-page command here that does not, so it reorders page structure directly.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts (filter ids with `withoutPageStructure` in run and enabled)
- size: line
- cause: page structure not filtered
- confidence: likely

## Alt-drag clone copies a selected page as an ordinary node
- where: packages/editing/src/actions/clone/action.ts:177 (cloneAction start)
- scenario: the selection includes a page and the user Alt-drags. `ids = selection.get()` is not filtered, so `rootsAmong`/`copyOps` copy the page node (with its `page` field) as plain content outside the page API, making a second page node the page model never registered. Duplicate-style commands elsewhere work from `operandContent`.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: page structure not filtered
- confidence: likely

## A clone whose behavior claims the commit with no ops forgets the last transform although nothing was written
- where: packages/editing/src/actions/clone/action.ts:141 (commitClone), :256 (onEnd)
- scenario: a clone behavior's `onEnd` answers `[]`. `commitClone` returns `{ committed: true, repeat: null }`, so `onEnd` calls `forgetTransform(scene)` and settles behaviors as committed, though the document did not change. The next Transform Again then falls back to a plain duplicate instead of repeating the move or rotate recorded before. An empty answer should report `committed: false`.
- evidence: read
- severity: low
- size: line
- cause: empty answer counted as commit
- confidence: likely

## The lasso commit drops the last stretch of the drag
- where: packages/editing/src/actions/lassoSelect/action.ts:150 (onMove), :200 (endLasso)
- scenario: the final move samples fall within `minVertexSpacing` of the last vertex, so they are only tracked in `currentX/currentY`, which the overlay draws as the closing line. On release, `endLasso` hit-tests `vertices` alone, so the polygon the user saw (through the current point) is not the polygon tested. With a large `minVertexSpacing`, or a quick flick at the end, a shape under that last stretch is shown inside the lasso and not selected. The current point should be appended before the hit test when it differs from the last vertex.
- evidence: read
- severity: low
- size: line
- cause: current point not in committed polygon
- confidence: likely

## `selectFromLasso` aborts the gesture when the adapter lacks `getSelection`, instead of passing to the next behavior
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:57 (selectFromLasso onEnd)
- scenario: a host's lasso adapter has no `getSelection`. `onEnd` returns `null`, which `reduceBehaviorEnd` reads as "abort", so later behaviors and the default commit never run. The same function returns `undefined` (pass to the next behavior) for an adapter with no hit test (:73), and its docstring says such an adapter "leaves a real lasso to the next behavior". The two missing-capability cases are answered two different ways.
- evidence: read
- severity: low
- size: line
- cause: null where undefined meant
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

<!-- done: 7 findings, files read: 35 -->
