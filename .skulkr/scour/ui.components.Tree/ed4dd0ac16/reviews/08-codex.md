## A row with both href and controls wraps its controls in a link
- where: packages/ui/src/components/Tree/TreeRow.tsx:88 (TreeRow)
- scenario: Add a visibility checkbox in controls to a node with an href. The checkbox is nested inside the anchor and the anchor's control-click path leaves default actions enabled, so a click on the control can follow the enclosing link. Controls should operate independently of the row link.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRowLead.tsx
- size: design
- cause: the anchor wraps both grid cells
- confidence: likely

## Independently mounted row controls can reenter the tab order
- where: packages/ui/src/components/Tree/treeGridKeys.ts:7 (useUntabbedControls)
- scenario: A control component renders a different button after its own state changes, without a Tree render. The replacement button keeps its default tab stop, so Tab enters the grid again after the roving row.
- evidence: read
- severity: medium
- size: function
- cause: tab stops are reconciled only on Tree commits
- confidence: sure

## External drop marks keep the old target when the tree changes under a stationary pointer
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:33 (useOutsideDrop)
- scenario: Hold an external drag over a row while the host expands a branch above it. The cached mark stays on the old row because the point and stable resolver have not changed. Releasing at that point picks the new row through targetAt, so the highlight and the actual drop disagree.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: function
- cause: effect dependencies omit drop geometry and policy inputs
- confidence: sure

## An outside drop can be committed after the pointer releases back inside the tree
- where: packages/ui/src/components/Tree/useTreeDrag.ts:165 (drop)
- scenario: The last move is over an accepting outside shelf, then pointerup arrives at a valid gap inside the tree without an intervening move. The shelf receives onDropOutside with an inside point, and onMove never sees the valid gap. A release that jumps in the opposite direction likewise never asks the shelf to accept it.
- evidence: read
- severity: medium
- size: function
- cause: release reuses outside acceptance from the last move
- confidence: sure

## Turning off reordering during a drag still allows an outside mutation
- where: packages/ui/src/components/Tree/useTreeDrag.ts:192 (rowDrag live)
- scenario: Start a row drag toward an outside shelf, then rerender with onMove removed while retaining onDropOutside. The tree no longer offers reordering, but the running drag remains live and releases into the shelf.
- evidence: read
- severity: medium
- size: line
- cause: liveness ignores whether reordering remains enabled
- confidence: sure

## Muting selection leaves previously selected rows in the drag payload
- where: packages/ui/src/components/Tree/useTreeDrag.ts:174 (move)
- scenario: Select A and B in multiple mode, then switch to selectionMode none and drag A. The tree exposes no selected rows but still moves A and B from its retained selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/Tree.tsx
- size: line
- cause: drag receives the retained set even when selection is inactive
- confidence: sure

## Keyboard indent can hide the moved row when controlled expansion is refused
- where: packages/ui/src/components/Tree/treeKeyboardMove.ts:41 (handleMoveKey)
- scenario: Render closed folder A followed by B with expandedIds fixed to an empty array, and update nodes in onMove. Alt+Right on B moves it into A and removes B from keyboard focus, although the indent guard says it should decline a move that cannot keep the row visible. useTreeFold.expand reports success even when no controlled expansion handler exists.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeUtils.ts, packages/ui/src/components/Tree/useTreeNav.ts
- size: design
- cause: expansion request treated as confirmed
- confidence: sure

## A tree tooltip does not return after a click while the pointer stays on its row
- where: packages/ui/src/components/Tree/treeRowPointer.ts:49 (bindRowPointer)
- scenario: Hover a tooltip-bearing leaf in the Tooltips story, click it, then rest the pointer over the same row again. Pointerdown clears the tip and timer, and there is no new pointerenter or keyboard focus to restart it. The user must move off the row and back.
- evidence: read
- severity: low
- size: function
- cause: press cancels the rest without a way to rearm it
- confidence: sure

## A selected current row can lose readable text in forced colors
- where: packages/ui/src/components/Tree/Tree.module.css:120 (current and muted row styles)
- scenario: Select a current or muted row under a Windows contrast theme. The selected row opts out of browser color adjustment and gets a Highlight background, but the later current or muted style overrides HighlightText with a theme color that can blend into Highlight.
- evidence: read
- severity: medium
- size: line
- cause: later foreground rules override the forced-color pair
- confidence: sure

## The copy and outside-drop stories allocate identifiers inside state updaters
- where: packages/ui/src/components/Tree/Tree.stories.tsx:202 (Copyable and DropFromOutside)
- scenario: Use Copyable or DropFromOutside at line 227 under React Strict Mode. React can invoke a state updater twice, advancing made.current twice and producing different node ids from identical updater inputs. The same drop should allocate its identifiers once before scheduling the state update.
- evidence: read
- severity: low
- size: line
- cause: impure updater mutates the id counter
- confidence: sure

## Disabled linked rows still expose browser navigation
- where: packages/ui/src/components/Tree/TreeRowLead.tsx:64 (TreeRowBox)
- scenario: Render a disabled row with an href, or disable the entire tree while its rows have links. Cmd/Ctrl-click or middle-click still follows the native anchor, despite the disabled row's activation contract. The anchor receives no information about either disabled state in the plain tree.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRow.tsx
- size: function
- cause: native link actions bypass disabled activation
- confidence: sure

## A disabled tree still runs native row controls
- where: packages/ui/src/components/Tree/Tree.tsx:176 (Tree)
- scenario: Supply a native button in a row's controls that removes an item, then set disabled or readOnly on Tree. The button still responds to clicks and can remove the item. The hold is conveyed through context read by kit controls, and the documented controls type also accepts native elements.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRow.tsx, packages/ui/src/components/Tree/treeRowKeys.ts
- size: design
- cause: controls cell has no hold enforcement for native children
- confidence: sure

## A row that becomes immovable during a drag is still moved
- where: packages/ui/src/components/Tree/useTreeDrag.ts:173 (move)
- scenario: Begin dragging an unlocked row, then lock it by setting immovable on its replacement node before releasing. The move still sends the locked row to onMove. A lock applied between pointerdown and the first move also fails for a row outside the selection, since draggedIdsFor returns that id directly.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeMoves.ts
- size: function
- cause: source eligibility is checked only at press
- confidence: sure

## Hover expansion can open a folder after the drop into it becomes forbidden
- where: packages/ui/src/components/Tree/useTreeDrag.ts:85 (useHoverExpand)
- scenario: Hover over a closed folder long enough to arm expansion, then change canDrop to reject that folder while the pointer remains still. The timer still opens it after the configured delay, even though the current policy rules out that target.
- evidence: read
- severity: low
- size: function
- cause: timer fires without revalidating the target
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
<!-- done: 14 findings, files read: 26 -->
