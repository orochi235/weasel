## A Cmd/Ctrl/Alt click on a linked row does nothing in a tree that drags (`onMove` set)
- where: packages/ui/src/components/Tree/useTreeDrag.ts:200 (useTreeDrag → onPointerDown, `startThresholdDrag(e, { origin: box, … })` and its `onClick`)
- scenario: a `Tree` with `onMove` and a node with `href`. The user Cmd-clicks (or Ctrl- or Alt-clicks) the row to open it in a new tab. `startThresholdDrag` is called without `captureAt`, so it defaults to `'press'` and captures the pointer on the tree container (`origin: box`) at pointerdown. As `ThresholdDragOptions.captureAt`'s own doc says, a capture at the press retargets the release, so the click lands on the `ul`/treegrid and not on the `<a>`. `onClick` sees `linked && mods.metaKey` and returns, expecting the browser to follow the link, but the click never reaches the anchor. No tab opens and no activation happens: the click is lost. The same happens with Ctrl and Alt (download). Without `onMove` it works, because `TreeRowBox` gets the click. Tree.href.test.tsx:83–107 misses this: it dispatches the click on the link itself, and jsdom's mocked `setPointerCapture` retargets nothing (useBarReorder.test.tsx:146 simulates that retargeting for this reason).
- evidence: read (thresholdDrag.ts:19–21, 94; pointerSession.ts:215 captures on origin at the press)
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts, packages/ui/src/components/Tree/Tree.href.test.tsx
- size: line
- cause: pointer captured at press retargets the modified click off the link
- confidence: likely

## A row's blur closes the tooltip another row opened under the pointer
- where: packages/ui/src/components/Tree/treeRowPointer.ts:42 (bindRowPointer → onBlur)
- scenario: keyboard focus is on row A. The pointer rests on row B, which has a `tooltip`, so B's tooltip opens (`rowTip` holds B). The user presses Tab to leave the tree, or focus moves away by script. A's `onBlur` calls `rowTip.clear()` unconditionally, and B's tooltip closes while the pointer is still resting on B. The tooltip does not reopen until the pointer leaves B and comes back. `onBlur` should clear only a tip that is A's own (`rowTip.tip?.id === node.id`), as focus opened it.
- evidence: read
- severity: low
- size: line
- cause: clear() not scoped to the blurring row's own tip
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

<!-- done: 2 findings, files read: 26 -->
