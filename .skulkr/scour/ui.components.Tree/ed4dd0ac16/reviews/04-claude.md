## A plain click on a linked row in a reorderable (non-grid) tree leaves focus on the inner link, and the row's keys go dead
- where: packages/ui/src/components/Tree/useTreeDrag.ts:200 (onPointerDown → onClick)
- scenario: `Tree` with `onMove`, no `controls`, a node with `href`. A plain click on that row: the pointerdown isn't prevented, so the mousedown focuses the nearest focusable element, the `<a tabIndex=-1>` (TreeRowLead.tsx:61), not the `li`. The click finishes through the drag's `onClick`, which calls `onPress` and then `swallowNextClick(box, { keepDefault: false })`. So TreeRowBox's own `onClick`, the only code that moves focus from the link to the `li` (TreeRowLead.tsx:57), never runs. The `li`'s `onFocus` ignores the event because `e.target !== e.currentTarget` (treeRowPointer.ts:35), so the roving tab stop doesn't move. Every later key lands on the `a`, and `rowKeyDown` returns at `e.target !== e.currentTarget` (treeRowKeys.ts:26). Arrows, Enter, type-ahead and Alt+arrow moves all do nothing until the user tabs away. Without `onMove`, the same click goes through TreeRowBox and focuses the `li`, so the two paths disagree.
- evidence: read (pointerSession.ts prevents only Escape's default, not pointerdown/mousedown)
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts, packages/ui/src/components/Tree/TreeRowLead.tsx
- size: function
- cause: link refocus lives only in TreeRowBox.onClick, which the drag path swallows
- confidence: likely

## When the tree becomes held mid-drag, `onCopy`, `onLink` and `onDropOutside` still fire, while `onMove` is dropped
- where: packages/ui/src/components/Tree/Tree.tsx:91 (Tree → useTreeDrag options)
- scenario: a drag is in flight, and a `Disabled`/`ReadOnly` scope or the `readOnly` prop turns on before the release (for example, a save starts). `onMove` is passed as `hold.refuses ? undefined : move`, so a move release does nothing. But `onCopy`, `onLink` and `onDropOutside` are passed through raw, and `useTreeDrag`'s `onEnd` reads them from `o.current`. Releasing with Alt held still calls `onCopy` on a held tree, and a release outside still calls `onDropOutside`. The Held docs say that under a hold nothing moves, by drag or by key.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/Tree.tsx
- size: line
- cause: hold gates only `onMove`
- confidence: likely

## Under `foldBy="leading"`, a branch with no `leading` has nothing to click to fold it
- where: packages/ui/src/components/Tree/TreeRowLead.tsx:31 (TreeRowLead)
- scenario: `foldBy="leading"` with `pressFolds={false}`, and a branch node with no `leading`. No twisty is drawn (`foldBy === 'twisty'` is false), and the fold span is drawn only when `leading != null`. A pointer user has no way to open or close that branch. The arrow keys still fold it.
- evidence: read
- severity: low
- size: line
- cause: fold target exists only when the consumer supplies `leading`
- confidence: sure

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
