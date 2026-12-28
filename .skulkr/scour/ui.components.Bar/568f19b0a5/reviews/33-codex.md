## A vertical Bar with one folded control understates the space the More button needs
- where: packages/ui/src/components/Bar/useBarOverflow.ts:110 (useBarOverflow)
- scenario: Put a short control such as a one-line readout in a vertical menu bar and give the bar less height than that control. It folds into a taller More button, yet the dock's minimum remains the short readout height after More has been measured. A dock using that minimum can allocate less height than the only visible button needs.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts
- size: line
- cause: single-item minimum ignores the active overflow trigger
- confidence: sure

## Two default-open menus in a group consume the same default
- where: packages/ui/src/components/Bar/barOnce.tsx:72 (useBarOnce)
- scenario: Put two independently keyed BarMenus in the same Bar.Group. Open and close the first, while the second has defaultOpen and is still waiting for its first action row. Fold the group into More and mount it again there after the action is registered. The second menu reads the first menu's spent bit and never opens automatically.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barOnce.tsx
- size: design
- cause: one spent bit per outer cell rather than per default
- confidence: sure

## Read-only BarMenu action rows still execute
- where: packages/ui/src/components/Bar/BarMenu.tsx:64 (BarMenu)
- scenario: Put the View BarMenu from the story under a read-only Bar.Group. Open View and select a registered Zoom action. The hold wraps only onChange. The schema resolver still enables registered actions and gives them direct trigger and begin callbacks, so activation reaches the registry even though read-only BarMenu promises rows that change nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: hold applies only to preference writes
- confidence: sure

## A fitted menu bar can take its flex sibling's space before trying shorter labels
- where: packages/ui/src/components/Bar/Bar.module.css:28 (.bar fit-room rule)
- scenario: In a 300 px flex row, put a 120 px nonshrinkable control alongside a Bar with fit and overflow="menu" whose full labels need 240 px. A 180 px allocation would let the label and overflow policies work. Once the fit scope records the full width, the bar's min-inline-size instead resolves against the whole 300 px host and forces the bar to at least 240 px even after the labels shorten. The row overflows and the fit or fold decision can be based on space the bar cannot use without overrunning the row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css
- size: function
- cause: fit width floor bypasses flex shrink
- confidence: sure

## A fitted vertical menu bar can keep abbreviated labels after its height recovers
- where: packages/ui/src/components/Bar/BarLine.tsx:60 (BarLine)
- scenario: Give a vertical overflow="menu" bar a fixed width and height, with fit enabled and a FitLabel inside a sideways button so shorter forms save height. Shrink the height until the label abbreviates, then restore the original height without changing width. The menu predicate measures height, but the fit scope records and compares the root's inline width before it retries full forms. The label stays abbreviated despite the restored height.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/FitLabel/FitLabel.tsx, packages/ui/src/components/FitLabel/fitRoom.ts
- size: design
- cause: overflow axis differs from recovery axis
- confidence: sure

## Resizing a menu bar can drop keyboard focus out of the bar
- where: packages/ui/src/components/Bar/useBarFold.ts:58 (useBarFold)
- scenario: Tab to the last button of a straight menu bar and shrink the window until that button folds. React unmounts the focused line copy, and the new copy sits in the inert measurement lane. The only handoff to More runs after a keyboard reorder, so the resize leaves focus at the document instead of moving it to the visible More trigger.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: design
- cause: focus handoff covers reorder only
- confidence: sure

## Folding discards uncontrolled field edits
- where: packages/ui/src/components/Bar/BarOverflow.tsx:54 (BarLane)
- scenario: Put a native input with defaultValue or a button with local toggle state in a keyed Bar.Item. Edit it on the line, then resize until it folds. Opening More mounts the item under a different parent and shows its initial state. Widening the bar remounts it again. The item key tracks measurement and reorder but cannot preserve its React state across these parents.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarOverflow.tsx, packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: overflow moves controls by unmounting and remounting them
- confidence: sure

## BarField accepts an inline paint control and silently draws a swatch
- where: packages/ui/src/components/Bar/BarField.tsx:21 (BarFieldProps)
- scenario: Pass kind="paint" and control="inline" to BarField. The shared PropertyControlProps admits the combination and the inline mode is a real PropertyControl option, but the paint branch always supplies control="swatch". The bar's documented swatch-only policy needs to be reflected in the accepted props.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarField.tsx
- size: design
- cause: inherited props admit an unsupported control variant
- confidence: sure

## Giving a fitted bar slightly more room can close its open More menu
- where: packages/ui/src/components/Bar/useBarFold.ts:59 (useBarFold)
- scenario: Open More on a horizontal fit bar that has shortened its labels and folded several cells. Increase its width by a few pixels, leaving too little room for another cell. The fit scope retries full labels and BarLine temporarily holds folding while it fits them again. This produces an empty rest for that render and clears open, so More ends up closed with the same items still folded.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarFold.ts, packages/ui/src/components/Bar/useBarOverflow.ts, packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: temporary fit probe is treated as a settled empty overflow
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

<!-- done: 9 findings, files read: 43 -->
