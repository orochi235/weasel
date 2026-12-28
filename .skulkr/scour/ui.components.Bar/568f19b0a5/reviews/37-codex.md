## Fitted menu bars refuse to share a constrained flex row
- where: packages/ui/src/components/Bar/Bar.module.css:28 (.bar[data-fit-room])
- scenario: Put two horizontal bars with fit and overflow="menu" in one 300px flex row. If each bar's full forms take 220px, each gets a 220px minimum from min(--fit-natural, 100%). Their combined minimum exceeds the host and neither bar sees the squeeze that would shorten its labels or fold its cells.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fit floor uses the whole host width for each flex item
- confidence: sure

## A vertical scrolling bar checks label fit along the wrong axis
- where: packages/ui/src/components/Bar/BarLine.tsx:60 (BarLine)
- scenario: Put vertical, framed, fit on a bar in a height-limited column and give its buttons FitLabel forms whose turned text could shorten the run. In scroll mode the default fit predicate checks scrollWidth against clientWidth, so a run that overflows only in height scrolls with the full labels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default inline overflow predicate used for a vertical flex run
- confidence: sure

## A vertical menu bar can unfold without restoring its full labels
- where: packages/ui/src/components/Bar/BarLine.tsx:60 (BarLine)
- scenario: Shrink a vertical fitted menu bar with turned labels until it takes a shorter form, then increase the host's height while keeping its width fixed. lineOverflows reads the correct height, but useFitScope records and compares clientWidth to decide whether to retry longer forms. The cells can come back onto the bar while the labels stay abbreviated.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx, packages/ui/src/components/FitLabel/fitRoom.ts
- size: design
- cause: fit retry dimension is independent of the measured overflow axis
- confidence: sure

## A single-cell docked bar reserves the full cell width after folding
- where: packages/ui/src/components/Bar/useBarOverflow.ts:110 (useBarOverflow)
- scenario: Place a menu bar holding one wide control beside another bar in a constrained ToolbarDock row. The fold can replace that one control with More, but the reported least remains the original control width even after More is measured. The dock slot therefore keeps demanding the wide control's room and can crowd the neighboring bar instead of using the smaller trigger.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: minimum length selects More only for multiple items
- confidence: sure

## Sibling nested bars erase one another's default-open history
- where: packages/ui/src/components/Bar/barOnce.tsx:41 (BarOnceScope)
- scenario: Place two nested bars in one outer Bar.Group, each with a differently keyed defaultOpen BarMenu. After closing the first menu, change a child of the second bar. The second bar's cleanup scans the same outer-item prefix and deletes the first menu's spent entry. If the outer group later folds and remounts, the first menu opens again.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: design
- cause: cache path omits nested bar instance identity
- confidence: sure

## A newly folded cell is mounted twice while More is open
- where: packages/ui/src/components/Bar/useBarFold.ts:60 (useBarFold)
- scenario: Open More, then add a keyed cell among the folded controls. Until it has been measured, the cell is in both rest and lane. A custom control mounted there with a mount callback or a fixed input id runs the callback twice or produces duplicate IDs for that render. The visible cell and its measurement need to share one mount or avoid simultaneous live copies.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/BarOverflow.tsx
- size: design
- cause: newly folded items are rendered in both the interactive and measuring lists
- confidence: sure

## Folded cells are no longer observed after moving into the measurement lane
- where: packages/ui/src/components/Bar/useBarOverflow.ts:71 (useBarOverflow)
- scenario: A straight menu bar in a fixed-size host folds one or more cells. With the menu closed, line and lane together still list the same keys in the same order and settled remains true. The rewatch effect therefore keeps its observations on the old elements after React remounts those cells in the lane. If a folded control subsequently becomes narrower while the root and remaining controls keep their sizes, the bar can leave it folded even though it now fits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observer dependencies flatten away the boundary between line and lane
- confidence: sure

## Opening More can reset label fitting and immediately close the menu
- where: packages/ui/src/components/Bar/useBarFold.ts:60 (useBarFold)
- scenario: Use fit and overflow="menu" with two buttons that each contain a FitLabel with long and short forms. Squeeze the bar until it shortens both and folds the second. Opening More removes the second button from the lane and mounts it under a reset FitScope. The outer scope loses a registered label, resets its step to zero, and reports a shorter form is available. BarLine suspends folding during that step, which removes More and clears its open state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: opening the menu changes the labels counted for fitting
- confidence: sure

## Curved bar menus open on the wrong side after a host rotation
- where: packages/ui/src/components/Bar/barSide.ts:14 (sideAtRun)
- scenario: Rotate an Along host by 90 degrees with CSS. A BarMenu whose local outward normal points up still requests top placement, although the outward normal now points to the side of the screen. Where there's room for the requested placement, the portaled menu follows that wrong screen side. More and BarPopover receive the same untransformed placement.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarAlong.tsx
- size: function
- cause: local curve normal is compared with viewport axes
- confidence: likely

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

<!-- done: 9 findings, files read: 43 -->
