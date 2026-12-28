## Two default-open menus in one group share one remount record
- where: packages/ui/src/components/Bar/barOnce.tsx:72 (useBarOnce)
- scenario: Put two BarMenu buttons in one keyed Bar.Group. Give the first menu rows immediately and give the second defaultOpen with an action group that registers its first action later. Set defaultOpen on the first menu too. After the first menu opens, narrow the bar so the group folds, then open More while the second menu still has no rows. When its first action registers, the second menu stays shut because the first menu spent the shared item path. The second menu should still be pending.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one spent flag per item path
- confidence: sure

## Growing a vertical bar's height does not restore full labels
- where: packages/ui/src/components/Bar/BarLine.tsx:57 (BarLine)
- scenario: Put a vertical Bar with fit and overflow="menu" in a fixed-width rail with adjustable height. Give it a field with a long label that turns sideways and a short form that fits upright. Shrink the rail until the label shortens, then grow only its height until the full form would fit. Folding uses vertical room but the fit scope retries full forms only when clientWidth grows, so the label stays short.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx, packages/ui/src/components/FitLabel/fitRoom.ts
- size: design
- cause: fit recovery tracks a different axis than overflow
- confidence: sure

## A fitted bar refuses the space left by other flex items
- where: packages/ui/src/components/Bar/Bar.module.css:28 (.bar[data-fit-room])
- scenario: In a 300px flex row, put a horizontal Bar with fit and overflow="menu" whose full labels need 260px beside a fixed 120px control. The bar's minimum is 260px because 100% refers to the whole row. The row overflows while the bar sees enough room for its full labels, so it neither shortens them nor folds cells. It should fit against its 180px share.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: natural-width floor ignores flex siblings
- confidence: sure

## The first reorder can start from a different order than the one on screen
- where: packages/ui/src/components/Bar/Bar.tsx:114 (Bar)
- scenario: Render keyed children C, B, A with keysOf returning the schema sequence A, B, C, no initial order, and onReorder storing the result. The bar draws C, B, A. With focus on C, Alt+Right targets B but writes A, B, C because C already follows B in the supplied key list. The resulting visible order should be B, C, A.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barOrder.ts
- size: function
- cause: display and reorder derive their initial order independently
- confidence: sure

## Resizing a bar can drop keyboard focus when a cell moves into More
- where: packages/ui/src/components/Bar/BarLine.tsx:81 (BarLine)
- scenario: Tab to the last button of a straight Bar with overflow="menu" and narrow the host until that button folds. The focused button is removed and its replacement is in an inert lane while More is closed. Focus falls back to the document. The More button should receive focus, as it does when a keyboard reorder folds the focused cell.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: design
- cause: focus handoff is limited to keyboard reorder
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
packages/ui/src/components/Bar/barCell.tsx
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMarks.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOnce.tsx
packages/ui/src/components/Bar/barOpened.tsx
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/layoutStub.fixtures.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarFold.ts
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useRedrawOnChange.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 5 findings, files read: 43 -->
