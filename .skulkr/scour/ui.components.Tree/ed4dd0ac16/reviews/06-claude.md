## A click on a linked row in a reorderable tree leaves focus on the link, so the tree's keys stop working
- where: packages/ui/src/components/Tree/useTreeDrag.ts:200 (useTreeDrag onPointerDown → onClick)
- scenario: Tree with `onMove` (non-grid) and a node with `href`. Plain click on that row. The `<a>` carries `tabIndex=-1`, so mousedown focuses the anchor, not the `li` treeitem. Without `onMove`, `TreeRowBox`'s own onClick (TreeRowLead.tsx:57) moves focus back to the `li` ("which would otherwise lose focus to the link"). With `onMove`, the threshold drag's `onClick` activates the row and calls `swallowNextClick(box, { keepDefault: false })`, whose capture listener on the tree's list does `stopImmediatePropagation`. React's onClick on the anchor never runs, so the refocus never happens. Focus stays on the anchor: the `li`'s onFocus and onKeyDown both see `e.target !== e.currentTarget` and ignore it (treeRowPointer.ts:37, treeRowKeys.ts:26). Arrow keys, Enter and type-ahead do nothing, and the roving tab stop does not move to the clicked row. Expected: same focus as the non-drag path, the treeitem focused.
- evidence: read (swallowClick.ts:12-18 confirms the capture-phase stopImmediatePropagation)
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts, packages/ui/src/components/Tree/TreeRowLead.tsx
- size: line
- cause: link refocus lives only in the swallowed click handler
- confidence: likely

## The forwarded ref is null while the tree shows its empty state
- where: packages/ui/src/components/Tree/Tree.tsx:105 (Tree, useImperativeHandle)
- scenario: `<Tree ref={r} nodes={[]} />`. The empty-state `div` (Tree.tsx:120) gets no ref, and the list that would fill `treeEl` is not mounted, so the handle is `null`. The comment above the handle says the ref's element changes "when the tree swaps with the empty state", and its deps include `isEmpty` for that, but nothing ever points it at the empty element. A consumer measuring or focusing the tree's box gets `null` until a node arrives. Expected: the ref holds the element drawn, the empty `div` included.
- evidence: read
- severity: low
- size: line
- cause: empty-state div not attached to treeEl
- confidence: sure

## A drag already under way still copies or links after the tree becomes disabled or read-only
- where: packages/ui/src/components/Tree/Tree.tsx:111 (Tree → useTreeDrag options)
- scenario: Tree has `onMove` and `onCopy`. A row drag starts, then `readOnly` (or a `Disabled` scope) turns on before the release. `onMove` is gated (`hold.refuses ? undefined : move`), so a plain release lands nothing. But `onCopy`, `onLink` and `onDropOutside` go to `useTreeDrag` ungated, and `onEnd` (useTreeDrag.ts:188-193) reads them from the latest options. Releasing with Alt held calls `onCopy`, and a release over a taker outside calls `onDropOutside`, on a held tree. Expected: a held tree lands nothing, as its Held docs say ("nothing moves, by drag or by key").
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/Tree.tsx, packages/ui/src/components/Tree/useTreeDrag.ts
- size: line
- cause: only onMove gated by hold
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

<!-- done: 3 findings, files read: 26 -->
