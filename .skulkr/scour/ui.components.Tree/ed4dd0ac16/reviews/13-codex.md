## A clipped tree accepts drops on rows behind adjacent UI
- where: packages/ui/src/components/Tree/useTreeDrag.ts:85 (outsideOf)
- scenario: Put a long tree inside a fixed-height scrolling sidebar with a drop shelf below it. Drag a row to the shelf, over the part of the tree clipped by the sidebar. The tree's own bounding rectangle extends over that point, so the tree skips onDragOutside and can reorder into a clipped row. The external drop handle also reports a target there.
- evidence: read
- severity: medium
- size: function
- cause: hit test ignores ancestor clipping
- confidence: sure

## Replacing an outside-drop callback strands the old target's highlight
- where: packages/ui/src/components/Tree/useTreeDrag.ts:125 (leaveOutside)
- scenario: A drag leaves the tree and onDragOutside marks a shelf. The parent switches shelves and replaces or removes that callback before the pointer comes back. The old shelf never gets its null notification. The new callback receives it if present, even if it never received the point.
- evidence: read
- severity: medium
- size: function
- cause: outside notification tracks IDs and effect without the recipient
- confidence: sure

## A missed release can commit a reorder at the pointer's return position
- where: packages/ui/src/components/Tree/useTreeDrag.ts:243 (rowDrag.end)
- scenario: Start dragging, release outside the browser without a delivered pointerup, and move the pointer back over a different row. ControlDrag reports a missed release through its commit path. The tree interprets the supplied point as a drop even though the actual release position is unknown.
- evidence: read
- severity: medium
- size: line
- cause: release handling ignores the missed end reason
- confidence: likely

## A disabled branch never hover-opens after it becomes enabled under the pointer
- where: packages/ui/src/components/Tree/useTreeDrag.ts:100 (useHoverExpand)
- scenario: Hover a dragged row over a closed disabled branch until the timer expires. The fold helper refuses to open it. Enable that branch while the pointer stays on it. The same branch ID still occupies the timer slot, so future moves over that branch never schedule an open until the pointer leaves its drop band.
- evidence: read
- severity: low
- size: function
- cause: fired timer remains associated with an ineligible branch
- confidence: sure

## External drop marks stay behind when the tree scrolls
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:34 (useOutsideDrop)
- scenario: Hold an external drag stationary over a scrollable tree and use the wheel. The row at the client point changes without a React render, so the mark continues to name the previous row while targetAt immediately returns the new one.
- evidence: read
- severity: medium
- size: function
- cause: external drop remeasurement depends on renders
- confidence: sure

## Modified selection retains disabled rows hidden in folded branches
- where: packages/ui/src/components/Tree/useTreeSelection.ts:32 (useTreeSelection)
- scenario: Select a child, fold its branch, then disable that child through new nodes. Cmd/Ctrl-click another row. The old disabled child stays selected because the toggle policy checks disabled only through the visible row lookup. Reopen the branch and make the same modified selection and the disabled child is dropped.
- evidence: read
- severity: low
- size: function
- cause: selection eligibility reads only visible nodes
- confidence: sure

## Shift-arrow skips updating the range when focus reaches an excluded row
- where: packages/ui/src/components/Tree/useTreeNav.ts:52 (useTreeNav)
- scenario: In multiple selection, start a range at A, extend through B and a disabled C to D, then Shift+Up back onto C. Focus reaches C but D remains selected. The range from A through C should contain A and B, skipping C itself.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeSelection.ts
- size: function
- cause: excluded endpoint suppresses the entire range update
- confidence: sure

## Up and Down in a control cell consume modified arrow keys
- where: packages/ui/src/components/Tree/treeGridKeys.ts:15 (controlCellKey)
- scenario: Focus a row button and press Alt+Down or Cmd/Ctrl+Up. The tree prevents the default and moves focus between rows. Modifier-aware row navigation leaves these chords alone or treats Alt+Down as a move, and control-cell horizontal arrows already preserve modified chords.
- evidence: read
- severity: low
- size: line
- cause: vertical arrow handling checks only the key
- confidence: sure

## A hidden first control blocks keyboard entry to visible controls
- where: packages/ui/src/components/Tree/treeGridKeys.ts:29 (enterControls)
- scenario: A row has two buttons and the first has the HTML hidden attribute while the second is visible. Right from the row selects the first button from the control selector, calls focus on it and consumes the key. Focus stays on the row and the visible button is unreachable by the advertised keyboard path.
- evidence: read
- severity: medium
- fix: packages/ui/src/rowControls.ts
- size: function
- cause: control traversal filters disabled elements but ignores hidden elements
- confidence: sure

## Pointer leave cancels a tooltip whose row still has keyboard focus
- where: packages/ui/src/components/Tree/treeRowPointer.ts:47 (bindRowPointer)
- scenario: Tab to a tipped row, move the pointer over it, then move the pointer away without clicking. The row still has visible keyboard focus but its tip closes or its pending rest is canceled. It stays gone until focus moves away and returns or the pointer comes back.
- evidence: read
- severity: low
- size: function
- cause: hover and focus share a rest without tracking its sources
- confidence: sure

## Single-selection trees can render multiple rows selected
- where: packages/ui/src/components/Tree/useTreeSelection.ts:27 (useTreeSelection)
- scenario: Switch a tree from multiple mode to single mode after selecting A and B, or pass the same controlled IDs while switching. Both rows retain aria-selected=true while the tree stops announcing itself as multiselectable. The single-selection mode should expose at most one selected row.
- evidence: read
- severity: medium
- size: function
- cause: selection mode gates edits but does not constrain drawn selection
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
packages/ui/src/components/Tree/TreeRowControls.tsx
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
<!-- done: 11 findings, files read: 27 -->
