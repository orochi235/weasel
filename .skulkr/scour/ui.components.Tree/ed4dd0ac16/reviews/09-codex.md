## The forwarded Tree ref is null while its empty element is mounted
- where: packages/ui/src/components/Tree/Tree.tsx:114 (Tree)
- scenario: Filter a tree to zero matches and read its forwarded ref to measure the placeholder. The empty div is mounted but has no ref, so the handle returns null instead of the replacement element described by the ref-switch comment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing ref on empty branch
- confidence: sure

## A linked treegrid row wraps its buttons in an anchor
- where: packages/ui/src/components/Tree/TreeRow.tsx:90 (TreeRow)
- scenario: Give a document row both an href and a trailing remove button. The rendered anchor contains the interactive button, producing invalid interactive nesting and conflating the row link with an independent control. The control cell should sit outside the link.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRowLead.tsx, packages/ui/src/components/Tree/Tree.module.css
- size: design
- cause: shared wrapper for the link and control cell
- confidence: sure

## Disabled links still navigate through native modified clicks
- where: packages/ui/src/components/Tree/TreeRowLead.tsx:64 (TreeRowBox)
- scenario: Ctrl/Cmd-click a disabled row with an href, or middle-click it. The native anchor still opens a tab because its handler leaves modified clicks to the browser and the anchor receives no disabled state in tree mode.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRow.tsx
- size: function
- cause: native link bypasses disabled activation guard
- confidence: sure

## Controls mounted by a child component reenter the tab order
- where: packages/ui/src/components/Tree/treeGridKeys.ts:8 (useUntabbedControls)
- scenario: A stateful row control replaces a toggle with a confirmation button on click. The child can commit without rerendering Tree, so the new button keeps its native tab stop and Tab can enter the row controls directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout effect observes only Tree renders
- confidence: sure

## A selected parent can carry an immovable child away
- where: packages/ui/src/components/Tree/treeMoves.ts:59 (draggedIdsFor)
- scenario: Select a folder and its immovable child, then drag the folder. The child is excluded from the carried IDs but remains inside the carried folder, so the story's applyMove moves the immovable child along with it despite the documented promise that a drag of a selection leaves it behind.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeKeyboardMove.ts, packages/ui/src/components/Tree/useTreeDrag.ts
- size: design
- cause: movement guard checks explicit carried IDs only
- confidence: sure

## An outside drop uses acceptance from the previous pointer position
- where: packages/ui/src/components/Tree/useTreeDrag.ts:166 (drop)
- scenario: Drag over an accepting outside target, then release at a different point inside the tree or over a rejecting target without an intervening pointermove. The outside callback receives a drop at that new point even though it accepted only the previous point. The inverse transition can lose a valid outside drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached hover verdict used at release
- confidence: sure

## A missed pointer release can move rows to wherever the pointer reenters
- where: packages/ui/src/components/Tree/useTreeDrag.ts:181 (rowDrag end)
- scenario: Drag outside the browser, release where the page receives no pointerup, then move back over a different row. Routing supplies the later point with reason missed, and Tree commits a drop there despite having no release position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missed release treated as a known drop point
- confidence: sure

## An active drag can commit IDs that no longer exist
- where: packages/ui/src/components/Tree/useTreeDrag.ts:194 (rowDrag live)
- scenario: Start dragging a row and have a concurrent document update delete it while other rows remain. The drag keeps its captured IDs and calls onMove with the deleted row when released over a valid gap. A row changed to disabled during the same sequence can still move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captured source validity never rechecked
- confidence: sure

## A stationary external drop mark can disagree with targetAt
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:37 (useOutsideDrop)
- scenario: Hold an external drag at a fixed point while a branch opens or the caller changes canDrop and rerenders. The mark effect does not rerun because the resolver reads updated options through a stable ref. targetAt reads the new geometry and policy immediately, so releasing can land somewhere other than the mark or be refused.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: function
- cause: preview dependencies omit drop policy and geometry changes
- confidence: sure

## Keyboard indent can hide the focused row in a controlled collapsed branch
- where: packages/ui/src/components/Tree/treeKeyboardMove.ts:41 (handleMoveKey)
- scenario: Pass expandedIds with a folder closed and omit onExpandedChange, then Alt+Right on its next sibling. expand reports success after requesting a controlled update that nobody applies. onMove still reparents the row into the closed folder and focus cannot follow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeUtils.ts
- size: function
- cause: expansion request treated as confirmed expansion
- confidence: sure

## A disabled tree row leaves its own embedded controls operable
- where: packages/ui/src/components/Tree/TreeRow.tsx:102 (TreeRow)
- scenario: Give a disabled row a Checkbox. The row announces aria-disabled, but the Checkbox receives no node-level hold. A pointer click can still change it, and enterControls can focus it from the row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeRowKeys.ts
- size: function
- cause: row disablement never reaches control cell
- confidence: sure

## Forced-colors selected text can lose its system foreground
- where: packages/ui/src/components/Tree/Tree.module.css:107 (selected row styles)
- scenario: Select a current or muted row in forced-colors mode. Forced color adjustment is off to preserve Highlight, but the later current or muted selector overrides HighlightText with a theme color, so the text can be unreadable on the system highlight.
- evidence: read
- severity: low
- fix:
- size: line
- cause: later color rules override forced-colors selection foreground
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

<!-- done: 12 findings, files read: 26 -->
