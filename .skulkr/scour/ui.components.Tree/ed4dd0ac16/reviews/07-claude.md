## A row dragged out of the tree and released off its box still moves, to the first or last gap
- where: packages/ui/src/components/Tree/useTreeDrag.ts:182 (onPointerDown → update / onEnd)
- scenario: a reorderable tree with no `onDragOutside` (or one answering false). Drag a row out past the tree's bottom edge (say onto a neighboring panel) and release. `update` and `onEnd` call `resolve` whatever `outsideOf` says, and `resolveDrop` clamps a y below every row to a gap after the last row (and one above to before the first). The tree draws a drop line while the pointer is far outside, and the release calls `onMove` with the rows sent to the end of the tree. Dragging a row out of the tree and letting go, the usual way to abandon a drag, should land nothing. The outside-drop path makes the opposite call for the same question: `useOutsideDrop.hitAt` returns null for any point off the tree's box.
- evidence: read (resolveDrop in packages/ui/src/dropTarget.ts:55-56 clamps to `gapAfter(rows, rows.length - 1, …)`)
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: line
- cause: off-box check used only for onDragOutside, not for the tree's own drop
- confidence: likely

## In a reorderable tree, clicking a link row leaves focus on the `<a>`, so the row's keys stop working
- where: packages/ui/src/components/Tree/useTreeDrag.ts:200 (onClick → swallowNextClick); packages/ui/src/components/Tree/TreeRowLead.tsx:57 (TreeRowBox onClick)
- scenario: a `Tree` with `onMove`, and a node with `href`. A plain click on it: the press focuses the `<a tabIndex=-1>` (focusable), not the `li`. TreeRowBox's `onClick` exists to move that focus to the `li`, but under a drag-enabled tree the click goes through useTreeDrag's `onClick`, which calls `swallowNextClick(box)`. That stops the native click in the capture phase (`stopImmediatePropagation`), so TreeRowBox's handler never runs. Focus stays on the link. The `li`'s `onFocus` ignores it (`e.target !== e.currentTarget`), so the tab stop isn't updated. Every later key reaches `rowKeyDown` with the link as target and returns at `e.target !== e.currentTarget`, so arrows, Enter and Alt+arrows do nothing until the user tabs out. Without `onMove` the same click focuses the `li` correctly.
- evidence: read (swallowClick in packages/routing/src/interactions/pointerSession/swallowClick.ts:13-15)
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: line
- cause: focus fix lives only in the click handler that the drag path swallows
- confidence: likely

## Mid-drag, a tree that becomes disabled or read-only still copies and links on release
- where: packages/ui/src/components/Tree/Tree.tsx:96 (useTreeDrag options)
- scenario: Tree gates only `onMove` on `hold.refuses` (`const onMove = hold.refuses ? undefined : move`), but passes `onCopy` and `onLink` through unchanged. A drag begun before a `Disabled` scope or `readOnly` turns on (for example, a save that locks the panel) and released with Alt held calls `onCopy` on the held tree. A plain move in the same state is correctly dropped, because `o.current.onMove` is now undefined. The Held docs say nothing moves in a held tree, and the outside-drop path refuses as well.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/Tree.tsx
- size: line
- cause: hold gate applied to one of three drop handlers
- confidence: sure

## The forwarded ref is null while the tree shows its empty state
- where: packages/ui/src/components/Tree/Tree.tsx:89 (useImperativeHandle) and :101 (empty return)
- scenario: `<Tree ref={r} nodes={[]} empty="No matches" />`. The empty `<div>` never gets `treeEl`, so `useImperativeHandle` (re-run on `isEmpty`, per its comment "the element behind the ref changes when the tree swaps with the empty state") hands the caller `null`. A consumer that focuses or measures the tree through its ref, for example after filtering everything out, gets null and throws or silently does nothing. The comment implies the ref should follow the empty element.
- evidence: read
- severity: low
- size: line
- cause: empty-state element not attached to treeEl
- confidence: sure

## RowTip restarts its rest timer on every parent render when `why` is an element
- where: packages/ui/src/components/Tree/RowTip.tsx:21 (useEffect deps `[rowId, why]`)
- scenario: a `why` built as JSX, such as a menu item's `disabledReason` given as `<span>…</span>` (MenuPanel passes `rowTipText(entry)`), is a new object on every render. Each parent render reruns the effect, which calls `rowTip.rest` and cancels the pending timer. A menu that re-renders more often than every 300 ms (pointer-move hover updates) never opens the tip. A string `why` is unaffected.
- evidence: read
- severity: low
- size: line
- cause: effect keyed on a ReactNode's identity
- confidence: likely

## Files read
packages/ui/src/components/Tree/RowTip.tsx
packages/ui/src/components/Tree/Tree.fixtures.ts
packages/ui/src/components/Tree/Tree.module.css
packages/ui/src/components/Tree/Tree.stories.module.css
packages/ui/src/components/Tree/Tree.stories.tsx
packages/ui/src/components/Tree/Tree.tsx
packages/ui/src/components/Tree/TreeGhost.tsx
packages/ui/src/components/Tree/TreeRow.tsx
packages/ui/src/components/Tree/TreeRowLead.tsx
packages/ui/src/components/Tree/index.ts
packages/ui/src/components/Tree/tree.fixture.ts
packages/ui/src/components/Tree/treeDropAt.ts
packages/ui/src/components/Tree/treeFilter.ts
packages/ui/src/components/Tree/treeGridKeys.ts
packages/ui/src/components/Tree/treeGuide.module.css
packages/ui/src/components/Tree/treeKeyboardMove.ts
packages/ui/src/components/Tree/treeMoves.ts
packages/ui/src/components/Tree/treeRowKeys.ts
packages/ui/src/components/Tree/treeRowPointer.ts
packages/ui/src/components/Tree/treeTypes.ts
packages/ui/src/components/Tree/treeUtils.ts
packages/ui/src/components/Tree/useOutsideDrop.ts
packages/ui/src/components/Tree/useRowTip.ts
packages/ui/src/components/Tree/useTreeDrag.ts
packages/ui/src/components/Tree/useTreeNav.ts
packages/ui/src/components/Tree/useTreeSelection.ts

<!-- done: 5 findings, files read: 26 -->
