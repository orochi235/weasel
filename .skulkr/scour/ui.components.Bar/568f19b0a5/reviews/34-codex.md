## Menus in the same bar cell share one default-open record
- where: packages/ui/src/components/Bar/barOnce.tsx:72 (useBarOnce)
- scenario: Put two BarMenu buttons in one Bar.Group, with defaultOpen on the second only. Click the first while the second is still waiting for its first row, then fold the group and open More after the second gains rows. The first menu's click spent the group's shared record, so the second no longer opens by default on remount.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the record identifies the cell but has no identity for individual consumers within it
- confidence: sure

## Straight overflow opens to the default side even inside a directional run
- where: packages/ui/src/components/Bar/BarLine.tsx:89 (BarLine)
- scenario: A vertical Bar in a RunScope with side="right" has a BarPopover that opens right on the line. Squeeze the same bar into overflow and More opens on the default popover side because BarLine supplies no side to it. The curved path passes its run side explicitly, and regular popover cells use the inherited side.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing run side on the straight overflow trigger
- confidence: likely

## Keyboard reordering stops at the visible prefix of an overflowing bar
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:178 (useBarReorderKeys)
- scenario: A, B, and C are three equal-width keyed buttons, and the bar has room for A, B and More, with C folded. Alt+Right on B consumes the event but leaves the order A, B, C. The next unit in the container's list is C, so the order should become A, C, B and focus should land on More when B folds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard neighbor lookup only considers mounted line units
- confidence: sure

## A vertical scrolling bar fits labels against its width instead of its height
- where: packages/ui/src/components/Bar/BarLine.tsx:60 (BarLine)
- scenario: In a height-constrained framed vertical bar with fit enabled, place a text-only toggle with a short form that saves height once turned to read along the bar. The bar scrolls as soon as the full form overflows vertically. useFitScope receives no overflow predicate in scroll mode and tests scrollWidth against clientWidth, so the height shortage never triggers shortening.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll mode uses the default inline-axis overflow test for a column bar
- confidence: sure

## A vertical overflow bar keeps abbreviated labels when it gets taller
- where: packages/ui/src/components/Bar/BarLine.tsx:60 (BarLine)
- scenario: Put a fitted vertical overflow bar at a fixed width and shrink its host height until a turned label abbreviates and cells fold. Grow the height enough for every full label. The fold unfolds from the new height, but the fit scope still compares clientWidth with its step threshold, so the labels stay abbreviated.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx, packages/ui/src/components/FitLabel/fitRoom.ts
- size: design
- cause: the fit scope's retry threshold only measures the inline axis
- confidence: sure

## Dividers prevent reordering a container's units across its nested runs
- where: packages/ui/src/components/Bar/barOrder.ts:80 (orderUnits)
- scenario: A PrefsBar section called text draws text.size, an inner section text.spacing with its own dividers and a gap field, then text.weight. Shift-reordering the spacing group before size writes the order spacing, size, weight for text. The order is recursively applied to three separate text runs because the divider entries break the run, so it cannot change those units' positions.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unkeyed dividers split a container before its order is resolved
- confidence: sure

## Growing or shrinking the bar can drop keyboard focus when a cell folds
- where: packages/ui/src/components/Bar/useBarFold.ts:56 (useBarFold)
- scenario: Focus the last button of an overflow bar, then narrow the editor's sidebar until that cell folds. The focused node is unmounted and its replacement sits in the inert measuring lane. The keyboard reorder hook restores focus only after a reorder, so a resize leaves focus on the document instead of moving it to More.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: a layout-driven fold has no focus handoff
- confidence: sure

## Inline paint is accepted as a BarField option and silently replaced
- where: packages/ui/src/components/Bar/BarField.tsx:109 (BarField)
- scenario: A consumer switches an existing kind="paint" control from PropertyField to BarField, preserving its control="inline" prop. It typechecks, but the rendering branch always overwrites it with "swatch". The bar's declared props should only accept the paint forms it supports.
- evidence: read
- severity: low
- fix:
- size: design
- cause: BarField reuses the full paint control union while exposing only the swatch form
- confidence: sure

## Opening More can close it again when folded cells have FitLabels
- where: packages/ui/src/components/Bar/useBarFold.ts:60 (useBarFold)
- scenario: Use fit and overflow="menu" with two multi-form labels. Constrain the bar until both labels are at their shortest forms and one is in the lane. Opening More drops that item's measuring copy and renders it outside the bar's fit scope, changing the registered label depths. The fit scope resets to step zero, which makes the bar hold folding while it shortens again. With no folded items during that pass, useBarFold clears open, so More closes even though the user just opened it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: opening the menu removes labels from the fit scope that controls the menu's existence
- confidence: likely

## Fit prevents an overflow bar from surrendering space to its siblings
- where: packages/ui/src/components/Bar/Bar.module.css:29 (horizontal fit-room rule)
- scenario: Put a fixed-width 120px sibling beside a fitted overflow bar with a full width of 240px in a 300px flex row. The bar's minimum is 240px because the rule compares its full width with 100% of the host. It overflows the row with its sibling and sees no shortage of its own, so the bar never shortens labels or folds cells into the available 180px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the fit-room minimum uses the host's full width as the bar's flex allocation
- confidence: sure

## A wrapped bar can leave a divider stranded at a row boundary
- where: packages/ui/src/components/Bar/barFrames.module.css:76 (wrap rule)
- scenario: A horizontal bar with wrap and divided draws 50px cells with an 8px gap in a 65px host. Flexbox puts the 1px divider after the first cell on row one and wraps the next cell, leaving a rule with nothing beside it on that row. BarDivider promises no rule at either end of a line.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: design
- cause: dividers are independent flex items and are trimmed only at the unwrapped list boundaries
- confidence: sure

## Mounting a sibling nested bar can erase another bar's default-open history
- where: packages/ui/src/components/Bar/barOnce.tsx:41 (BarOnceScope)
- scenario: Put a nested bar with a keyed default-open View menu inside an outer Bar.Group. After View opens and is closed, add a second nested bar in that group with a different set of keys. Its scope prunes the shared record using the same group prefix, dropping View's record. Folding the group and opening More mounts View again and unexpectedly reopens it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: sibling nested bars share one pruning namespace
- confidence: sure

## A left-to-right curved bar can inherit right-to-left drop indicators
- where: packages/ui/src/components/Bar/BarAlong.tsx:141 (BarAlong)
- scenario: Inside a right-to-left curved toolbar cell, render another curved toolbar with rootAttrs.dir set to ltr and its own reorder handler. Drag an inner cell before an upright inner neighbor. The inner bar reads its order as LTR but leaves --bar-run unset, so the drop indicator inherits -1 from the outer curved bar and appears after the neighbor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only RTL roots set the inherited drop-direction variable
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

<!-- done: 13 findings, files read: 43 -->
