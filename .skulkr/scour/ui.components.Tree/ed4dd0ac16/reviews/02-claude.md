# Findings: ui.components.Tree

## In a tree with `onMove`, a Cmd/Ctrl/Alt click on an `href` row never reaches the link, so the browser opens nothing
- where: packages/ui/src/components/Tree/useTreeDrag.ts:204 (onPointerDown, onClick)
- scenario: `<Tree onMove={…} nodes={[{ id: 'a', label: 'A', href: '/a' }]} />`, Cmd-click row A. `startThresholdDrag` is opened with `origin: box` and the default `captureAt: 'press'`, so the tree's list captures the pointer at the press (pointerSession.ts:215). The release is retargeted to the list, and the click that follows lands on the list, the common ancestor, never on the `<a>` (thresholdDrag.ts:19-20 says exactly this). `onClick` returns early "leaving it to the browser", but the anchor's activation behavior never runs: no new tab, and no activation either. The promise in `TreeNode.href` ("a click with Cmd, Ctrl or Alt … are left to the browser") holds only in a tree that does not drag. Tree.href.test.tsx:83-92 hides it by dispatching the click on the anchor itself, which a real browser does not do under capture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: function
- cause: pointer captured at press retargets the link's click
- confidence: likely

## In a tree with `onMove`, a plain click on an `href` row leaves focus on the `<a>`, and the row's keys stop working
- where: packages/ui/src/components/Tree/useTreeDrag.ts:204 (onPointerDown, onClick); packages/ui/src/components/Tree/TreeRowLead.tsx:58 (TreeRowBox)
- scenario: a plain `Tree` (not a treegrid) with `onMove` and a row with `href`; click the row, then press ArrowDown. The `<a>` has `tabIndex={-1}`, so the press focuses it, not the `li`. In a tree that does not drag, `TreeRowBox`'s click handler moves focus to the `li`. Here the drag's `swallowNextClick` stops that click, and `onClick` calls `onPress` without moving focus. Keydown then fires with the `<a>` as target, and `rowKeyDown` returns at `e.target !== e.currentTarget` (treeRowKeys.ts:26). The `li`'s `onFocus` also ignored the focus (treeRowPointer.ts:38), so the roving tab stop doesn't move. Expected: focus lands on the treeitem, as it does without `onMove`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: line
- cause: focus redirect lives only in the click the drag swallows
- confidence: likely

## A drag begun in the tree and released well outside it still moves the rows, where a drop from outside is refused off the box
- where: packages/ui/src/components/Tree/useTreeDrag.ts:167 (update) and :195 (onEnd)
- scenario: a tree with `onMove` and no `onDragOutside` (the default). Drag a row 300px off the side of the tree, or far below it, and let go to abandon the drag. `taken` is false, so `resolve` runs `dropAt` on the off-box point, and `resolveDrop` snaps it to the nearest row and level. The mark stays drawn, and the release calls `onMove`. `useOutsideDrop.hitAt` makes the opposite choice and returns `null` for any point off the tree's box (useOutsideDrop.ts:35). So the same question, whether a point off the box lands anywhere, gets two answers. Expected: off the box, no mark and no move, unless `onDragOutside` takes the drop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: line
- cause: no off-box test on the internal drag path
- confidence: likely

## `foldBy="leading"` gives a branch with no `leading` no fold control at all
- where: packages/ui/src/components/Tree/TreeRowLead.tsx:31 (TreeRowLead)
- scenario: `<Tree foldBy="leading" pressFolds={false} nodes={[{ id: 'b', label: 'B', children: [...] }]} />`, where the node has no `leading`. `foldBy === 'twisty'` is false, so no twisty is drawn, and `leading != null` is false, so no foldable glyph is drawn either. A pointer user has nothing to click to open B (only the arrow keys fold it). Its label also starts at the full gutter with nothing in it. Expected: a fallback fold mark, or a branch lead that folds anyway.
- evidence: read
- severity: low
- size: line
- cause: fold handle gated on `leading != null`
- confidence: sure

## With `hang` and `foldBy="leading"`, a leaf's hung glyph sits off the branch glyphs' column
- where: packages/ui/src/components/Tree/Tree.module.css:37 (`.tree[data-hang] … .leading`)
- scenario: `hang` + `foldBy="leading"`, both glyphs 16px. A branch's glyph starts at `-gutter`, x = 0 of the row's content box. The leaf's hung glyph starts at `gutter − hung − space-2` = `space-3 − space-2`. Leaf glyphs therefore sit that far right of the branch glyphs at the same level. A leaf's hung glyph has no rule for the `leading` gutter, which is `mark + space-3`. The twisty case sizes `.twisty` to `gutter − space-2`, so its glyphs line up there.
- evidence: read
- severity: low
- size: line
- cause: hang offset assumes the twisty gutter's `space-2`
- confidence: likely

## The forwarded ref is `null` while the tree shows its empty state
- where: packages/ui/src/components/Tree/Tree.tsx:101 and :116
- scenario: `<Tree ref={r} nodes={[]} empty="No matches" />` (a filter with no hits, as in the Filtered story). The empty `div` takes no ref, so `treeEl.current` is `null`, and `useImperativeHandle` hands the consumer `null`. The comment at :99 says the element behind the ref changes when the tree swaps with the empty state, but no element is behind it. A consumer that measures or focuses the tree through the ref gets `null` while it is filtered empty.
- evidence: read
- severity: low
- size: line
- cause: empty-state div not given `treeEl`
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

<!-- done: 6 findings, files read: 26 -->
