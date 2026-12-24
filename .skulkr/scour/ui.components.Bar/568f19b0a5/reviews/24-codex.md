## Reordering a multi-button cell can move focus to the wrong button
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:78 (useBarReorderKeys)
- scenario: Focus the second button in a keyed Bar.Group and use Alt+Arrow to move that group across a sibling. If React's DOM move drops focus, the recovery code focuses the first button in the group instead of the button that initiated the move.
- evidence: read
- severity: medium
- size: function
- cause: refocus records the unit but discards the focused control
- confidence: sure

## Reordering an inner bar can move a cell in the outer bar
- where: packages/ui/src/components/Bar/useBarReorder.ts:25 (ownUnitAt)
- scenario: Put an inner reorderable Bar with an unkeyed button in a keyed outer Bar.Group. Cmd-drag or Alt+Arrow on the inner button. Its nearest unit is the outer group, and ownClosest returns that same group after crossing the inner root. The outer bar can move its group from input inside the inner bar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: nested root check relies on finding an inner unit
- confidence: sure

## A menu waiting to open ignores later schema or value changes
- where: packages/ui/src/components/Bar/BarMenu.tsx:74 (BarMenu)
- scenario: Mount a defaultOpen menu whose rows are initially all hidden by a condition on a preference. Enable that preference while the menu is still mounted. The resolver now has rows, but the pending open attempts only on registry notifications or effect dependency changes, so the menu stays closed.
- evidence: read
- severity: low
- size: function
- cause: automatic open retries omit schema and values changes
- confidence: sure

## Percentage gaps cause menu overflow to fold cells prematurely
- where: packages/ui/src/components/Bar/useBarOverflow.ts:131 (roomOf)
- scenario: Set the documented bar gap custom property to 10% on a horizontal menu bar in a 60px-wide content box. Layout resolves the gap to 6px, but roomOf passes the computed percentage string directly to cssPx instead of resolving it against the content box, so the line budget can disagree with the actual layout.
- evidence: read
- severity: low
- size: function
- cause: gap measurement assumes a pixel-valued computed style
- confidence: likely

## Menu overflow hides cells that could fit on a wrapped line
- where: packages/ui/src/components/Bar/BarLine.tsx:41 (BarLine)
- scenario: Set wrap and overflow="menu" on a horizontal bar with room for two rows. Three buttons that fit over two rows are still measured against a single row and folded into More. The wrap option promises a second line before overflow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts
- size: design
- cause: overflow budget ignores wrapping
- confidence: sure

## A curved bar drops the spacer's push-to-end behavior
- where: packages/ui/src/components/Bar/BarAlong.tsx:66 (BarAlong)
- scenario: Place a Bar.Spacer between Undo and Save on a long arc, or use a Bar.Group with end for Save. The curved bar passes the spacer's measured width as an ordinary length. The spacer has no intrinsic width and the items are positioned individually, so Save stays next to Undo instead of moving to the far end.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: design
- cause: the curved layout has no allocation for flexible space
- confidence: sure

## A horizontal action run stacks vertically when nested in a vertical bar
- where: packages/ui/src/components/Bar/Bar.module.css:307 (.actions)
- scenario: Render a horizontal PrefsBar containing an actions leaf inside a cell of a vertical Bar. The inner bar advertises horizontal orientation, but its actions wrapper matches the outer bar's vertical descendant selector and stacks. The inner menu overflow budget also sees the stack's width instead of a row of actions.
- evidence: read
- severity: medium
- size: function
- cause: orientation selector crosses the nested bar boundary
- confidence: sure

## Keyboard reorder preserves a stale value of aria-keyshortcuts
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:86 (useBarReorderKeys)
- scenario: A keyed button declares aria-keyshortcuts="Delete" and changes it to "Backspace" when the active command changes. The Bar layout effect restores Delete plus its reorder chords from the first render. Turning reorder off restores Delete again, even though the button now declares Backspace.
- evidence: read
- severity: low
- size: function
- cause: snapshots authored shortcuts only once per DOM element
- confidence: sure

## A curved bar's fit check rounds away fractional cell widths
- where: packages/ui/src/components/Bar/BarAlong.tsx:135 (drawnLength)
- scenario: With several text-bearing cells measured at fractional CSS pixels, their integer offsetWidth values can together fall below the run length even though the actual cell lengths used by the run exceed it. The bar starts scrolling with the long labels when a shorter form would fit.
- evidence: read
- severity: low
- size: line
- cause: fit check and run placement use different width measurements
- confidence: sure

## Files read

packages/ui/src/components/Bar/Bar.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.tsx
packages/ui/src/components/Bar/Bar.stories.module.css
packages/ui/src/components/Bar/Bar.stories.tsx
packages/ui/src/components/Bar/Bar.tsx
packages/ui/src/components/Bar/BarAlong.module.css
packages/ui/src/components/Bar/BarAlong.tsx
packages/ui/src/components/Bar/BarField.fixtures.tsx
packages/ui/src/components/Bar/BarField.stories.tsx
packages/ui/src/components/Bar/BarField.tsx
packages/ui/src/components/Bar/BarLine.tsx
packages/ui/src/components/Bar/BarMenu.stories.tsx
packages/ui/src/components/Bar/BarMenu.tsx
packages/ui/src/components/Bar/BarOverflow.tsx
packages/ui/src/components/Bar/BarPopover.stories.tsx
packages/ui/src/components/Bar/BarPopover.tsx
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 9 findings, files read: 36 -->
