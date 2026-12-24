## Release can go to an outside target after the pointer returns inside
- where: packages/ui/src/components/Tree/useTreeDrag.ts:169 (drop)
- scenario: An outside destination accepts the last move, then the release arrives inside the tree before another move event is processed. The tree calls onDropOutside with the inside coordinates instead of resolving the release against its own rows. In the reverse direction it can miss an accepting outside destination.
- evidence: read
- severity: medium
- size: function
- cause: cached outside acceptance used for a different release point
- confidence: sure

## External drop preview stays stale when the tree changes under a stationary pointer
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:36 (useOutsideDrop)
- scenario: An external drag rests over a branch while controlled expandedIds change and rows shift under the pointer. The effect has stable dependencies at the same coordinates and keeps the old mark, while dropRef.targetAt resolves the new rows.
- evidence: read
- severity: medium
- size: function
- cause: preview dependencies omit hit-test inputs
- confidence: sure

## Rows with no selection UI can still drag or move a hidden selection
- where: packages/ui/src/components/Tree/Tree.tsx:119 (Tree)
- scenario: Select A and C in a multiple-selection tree, then switch selectionMode to none with onMove still enabled. No row exposes selection, but dragging A still carries C. Keyboard moves receive the same hidden set.
- evidence: read
- severity: medium
- size: line
- cause: move paths use stored selection regardless of selection mode
- confidence: sure

## Selected current, muted, and disabled rows can lose their forced-colors text contrast
- where: packages/ui/src/components/Tree/Tree.module.css:121 (row color rules)
- scenario: Select a muted row such as Legacy.tsx in the Selectable story while forced colors are active. The selected rule opts out of color adjustment and sets HighlightText on Highlight, but the later muted rule has equal specificity and supplies the theme's subtle foreground instead. The current and disabled rules can override HighlightText the same way.
- evidence: read
- severity: medium
- size: line
- cause: later foreground rules override the system color pair
- confidence: sure

## Link rows put their action buttons inside an anchor
- where: packages/ui/src/components/Tree/TreeRow.tsx:89 (TreeRow)
- scenario: Give a file row both href and a remove button in controls. TreeRowBox makes the whole row an anchor, including the button. This creates invalid nested interactive markup and leaves the link's default action available on a control click that does not prevent default.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRowLead.tsx
- size: design
- cause: link wraps the control cell
- confidence: sure

## Controls mounted by a child after the tree renders become extra tab stops
- where: packages/ui/src/components/Tree/treeGridKeys.ts:8 (useUntabbedControls)
- scenario: A row's actions component reveals a second button after its own state changes. Tree does not render again, so its layout effect never untabs the new button. Tab can now enter the action cell directly.
- evidence: read
- severity: medium
- size: function
- cause: parent layout effect does not observe descendant commits
- confidence: sure

## A control that claims an arrow key still moves focus out of its row
- where: packages/ui/src/components/Tree/treeGridKeys.ts:18 (controlCellKey)
- scenario: A row button with an open popup handles ArrowDown and calls preventDefault to keep focus in the popup. When the event bubbles through the row, controlCellKey calls go anyway, moving focus to the next row.
- evidence: read
- severity: medium
- size: line
- cause: control-cell dispatch ignores defaultPrevented
- confidence: sure

## A row tooltip stops working when its anchor is replaced under the same id
- where: packages/ui/src/components/Tree/RowTip.tsx:17 (RowTip)
- scenario: Keep the highlighted row id and its tooltip text while replacing the DOM element for that row. useRowTip clears an open tooltip whose old element detached (or skips the pending open), and RowTip never rests on the replacement because neither dependency changes.
- evidence: read
- severity: low
- size: function
- cause: tooltip rest only keys on row id and content presence
- confidence: sure

## Touch scrolling can cancel row reorder before it starts
- where: packages/ui/src/components/Tree/Tree.module.css:63 (row rule)
- scenario: In a vertically scrollable file tree, touch a draggable row and move upward to reorder it. Rows leave touch-action at its default, so the browser can take over the vertical gesture as scrolling and cancel the pointer stream.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRow.tsx
- size: line
- cause: draggable rows do not declare touch gesture ownership
- confidence: likely

## Removing onMove leaves an active row drag able to copy or drop outside
- where: packages/ui/src/components/Tree/useTreeDrag.ts:192 (useTreeDrag)
- scenario: Start dragging in an editable tree, then have its host remove onMove while keeping onCopy or onDropOutside. enabled becomes false, but live checks only held, so the gesture can still mark rows and invoke the remaining drop callback even though dragging is now off.
- evidence: read
- severity: medium
- size: line
- cause: active drag liveness omits enabled
- confidence: sure

## The external drop story allocates ids inside a replayable state updater
- where: packages/ui/src/components/Tree/Tree.stories.tsx:227 (DropFromOutside)
- scenario: Drop a file while React Strict Mode is enabled. React can call the nodes updater twice for the same drop, and each invocation increments made and constructs a different id. A replayed update should use the id assigned to that drop.
- evidence: read
- severity: low
- size: line
- cause: side effect in a state updater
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

<!-- done: 11 findings, files read: 26 -->
