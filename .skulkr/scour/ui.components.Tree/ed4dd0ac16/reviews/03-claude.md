## A drag released anywhere off the tree still moves its rows
- where: packages/ui/src/components/Tree/useTreeDrag.ts:186 (onPointerDown → update / onEnd)
- scenario: a tree with `onMove` and no `onDragOutside` (or one answering false). Drag a row out of the sidebar and release it over the canvas, or far below the tree. `update` and `onEnd` call `resolve` whatever `outsideOf(box, …)` says, and `resolveDrop` clamps a point past the last row into `gapAfter(last row)`. The rows get moved to the end of the tree and a drop mark shows while the pointer is far away. A release off the tree should land nowhere. The tree's own external-drop hit test (`useOutsideDrop.hitAt`) does refuse points off its box, so the two paths answer "does a point off the tree land?" differently.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: function
- cause: no box test before resolve on the internal-drag path
- confidence: likely

## With `onMove`, clicking a link row leaves focus on the `<a>`, which silences the tree's keys
- where: packages/ui/src/components/Tree/useTreeDrag.ts:200 (onClick) ; packages/ui/src/components/Tree/TreeRowLead.tsx:59 (TreeRowBox onClick)
- scenario: a reorderable tree (`onMove`) holding a node with `href`. A mousedown on that row focuses the anchor (`<a href tabindex=-1>` is mouse-focusable in Chrome). `TreeRowBox`'s onClick is what moves focus back to the `li`. Here it never runs: `startThresholdDrag` captures the pointer on the tree box at the press, which retargets the click, and `swallowNextClick` eats it. `useTreeDrag`'s `onClick` calls `onPress` but focuses nothing. Focus stays on the `<a>`. Arrow keys, Enter and type-ahead then arrive with `e.target !== e.currentTarget` and `rowKeyDown` drops them. `onFocus` filters on the same test, so the roving tab stop doesn't follow either. Without `onMove` the same click works.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts, packages/ui/src/components/Tree/TreeRowLead.tsx
- size: function
- cause: refocus lives only in TreeRowBox's click, which the drag path swallows
- confidence: likely

## The forwarded ref is null while the tree shows its empty state
- where: packages/ui/src/components/Tree/Tree.tsx:96 (useImperativeHandle) and :112 (empty return)
- scenario: render `<Tree ref={r} nodes={[]} />`. The empty `<div>` carries no `ref={treeEl}`, so `useImperativeHandle` hands `r` `treeEl.current`, which is null. The comment over the handle says the element changes when the tree swaps with the empty state, so a consumer measuring or focusing the tree gets null with an element on screen. It should get the empty-state div.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/Tree.tsx
- size: line
- cause: empty-state element not attached to treeEl
- confidence: sure

## RowTip restarts its rest timer on every render that passes a JSX `why`
- where: packages/ui/src/components/Tree/RowTip.tsx:15 (useEffect deps `[rowId, why]`)
- scenario: a menu passes `why={<>Needs a selection</>}` or any element built in render. Each render of the host makes a new `why`, so the effect reruns and `rowTip.rest` cancels the pending `after(restMs)` and starts again. A host that re-renders more often than every 300 ms (a hover state, a live value) never shows the tooltip. The effect is meant to fire when what is shown changes, not on element identity.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/RowTip.tsx
- size: function
- cause: effect keyed on ReactNode identity
- confidence: likely

## Under `foldBy="leading"`, a branch's label shifts off its leaves' labels once `--wzl-tree-leading-size` differs from the fold size
- where: packages/ui/src/components/Tree/Tree.module.css:147 (`.leading[data-tree-twisty]`) and :19 (`.tree[data-fold='leading']`)
- scenario: a host sets `--wzl-tree-leading-size: 20px` and leaves `--wzl-tree-fold-size` unset. The gutter is still `16px + space-3`. The branch's fold glyph is `20px` wide, pulled back by the gutter, with `space-3 − space-2` after it and the row gap. The branch's label starts at `20px + space-3`, and a leaf's at the gutter, `16px + space-3`. Branch labels sit 4 px right of their sibling leaves, which defeats the alignment the gutter exists for.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/Tree.module.css
- size: line
- cause: gutter and glyph width read different custom properties
- confidence: likely

## A press in a leaf's twisty gutter can't start a drag
- where: packages/ui/src/components/Tree/useTreeDrag.ts:155 (onPointerDown) ; packages/ui/src/components/Tree/TreeRowLead.tsx:29
- scenario: under the default `foldBy="twisty"`, every row draws the gutter span with `data-tree-twisty=""`, leaves included, which have no mark and no click handler. `onPointerDown` returns on `closest('[data-tree-twisty]')`, so a press in the leftmost 13 px of a leaf row activates it on release but never drags. Only a branch's mark should be exempt.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/TreeRowLead.tsx
- size: line
- cause: twisty marker attribute set on leaves too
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
