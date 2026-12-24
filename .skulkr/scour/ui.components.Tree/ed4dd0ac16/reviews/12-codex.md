## Forced-colors selection text can lose its contrast on current rows
- where: packages/ui/src/components/Tree/Tree.module.css:120 (current row color)
- scenario: Mark the current item selected in a selectable navigation tree and enable forced colors. The selected rule opts the row out of forced recoloring and sets Highlight and HighlightText, but the later current rule overrides HighlightText with the normal accent color. The selected current row should retain the system selection foreground against Highlight.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: later foreground rule overrides forced-colors selection
- confidence: sure

## Outside drops use acceptance from the last move instead of the release
- where: packages/ui/src/components/Tree/useTreeDrag.ts:166 (drop)
- scenario: Drag over an accepting shelf, then release just back inside the tree before another move is delivered. The cached outside acceptance sends the release to onDropOutside even when the release point is inside. Conversely, a release that first reaches the shelf after an inside move never asks the shelf. A modifier change at release can also commit an effect the shelf never accepted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outside acceptance cached independently of release point and effect
- confidence: sure

## A stationary external pointer keeps a stale drop mark when rows change
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:33 (useOutsideDrop)
- scenario: In DropFromOutside, keep the pointer stationary while an update reorders the nodes or opens a branch. The effect only depends on coordinates and hitAt, and Tree supplies a stable resolver whose ref now sees the changed rows. The old row keeps the indicator while targetAt uses the new layout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: function
- cause: mark invalidation omits committed row geometry inputs
- confidence: sure

## A linked treegrid row wraps its controls inside an anchor
- where: packages/ui/src/components/Tree/TreeRow.tsx:90 (TreeRow)
- scenario: Give a documentation row both an href and a star checkbox, using the controls pattern in WithControls. TreeRowBox renders an anchor around the entire row, including the checkbox. This nests interactive content inside a link, and skipping the row's click handler for the control still leaves native link behavior available for clicks on button-like descendants. The control and link need independent activation targets.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRowLead.tsx
- size: design
- cause: link boundary includes the control cell
- confidence: sure

## Controls mounted by a child update become extra tab stops
- where: packages/ui/src/components/Tree/treeGridKeys.ts:8 (useUntabbedControls)
- scenario: Put a toggle in controls that reveals an additional button through its own local state. The toggle's update mounts the button without rendering Tree, so the tree's layout effect never untabs it. Tab can now stop on that button in addition to the roving row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: tab order normalization only runs on parent renders
- confidence: sure

## A disabled link still opens through the browser's modified-click path
- where: packages/ui/src/components/Tree/TreeRowLead.tsx:64 (TreeRowBox)
- scenario: Disable a tree with linked documentation rows and Ctrl-click or middle-click one. The row still renders a live href and the browser can open it while the tree is held. Plain activation honors the hold, and disabled rows should suppress native navigation as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRow.tsx, packages/ui/src/components/Tree/Tree.tsx
- size: function
- cause: native link activation bypasses disabled state
- confidence: sure

## Indenting can hide the focused row when controlled expansion stays closed
- where: packages/ui/src/components/Tree/treeKeyboardMove.ts:41 (handleMoveKey)
- scenario: Use onMove with controlled expandedIds and no expansion callback, keeping a preceding folder closed. Alt+Right on its following sibling requests expansion. useTreeFold.expand returns true even though no state changes, so the move lands under the closed folder and focus cannot follow the row. The keyboard move should preserve a visible focus target when the branch stays closed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeUtils.ts
- size: design
- cause: expansion request treated as confirmed open state
- confidence: sure

## Removing the source during a drag can deliver a move for a deleted row
- where: packages/ui/src/components/Tree/useTreeDrag.ts:192 (rowDrag live)
- scenario: In a controlled file tree, start dragging a row and let a background refresh remove it while other rows stay mounted. The run's liveness only checks a tree-wide hold and the release still delivers the original dragged ids to onMove. The drag should cancel or exclude rows that are gone before committing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carried ids never revalidated against committed nodes
- confidence: sure

## A throwing drop callback leaves the tree stuck in drag state
- where: packages/ui/src/components/Tree/useTreeDrag.ts:179 (rowDrag end)
- scenario: A caller applies a move through a synchronous document command that throws, for example when its destination has been deleted. The exception from onMove exits end before it clears pressed, the hover timer, the outside preview, or drag state. Subsequent presses are refused and the ghost can stay visible. Cleanup should run even when the callback fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: consumer callback runs before unprotected teardown
- confidence: sure

## Turning off reordering mid-drag can still deliver an outside drop
- where: packages/ui/src/components/Tree/useTreeDrag.ts:194 (rowDrag live)
- scenario: A file pane switches out of reorder mode by removing onMove while keeping its shelf callbacks installed. An active drag survives because live only checks held, so onDropOutside still fires on release over the shelf. Removing the callback that enables reordering should end the active run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: liveness omits the enable flag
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

<!-- done: 10 findings, files read: 26 -->
