## Default-open menus miss an initially empty schema becoming populated
- where: packages/ui/src/components/Bar/BarMenu.tsx:73 (BarMenu)
- scenario: Mount a default-open menu whose only row has a showIf depending on a preference that is initially false. Change the preference through a separate control so the menu rerenders with a visible row → the menu remains shut until an unrelated action registry notification or a manual click. The pending default should be retried when the menu can first open.
- evidence: read
- severity: low
- size: function
- cause: retry observes action registrations and disabled state only
- confidence: sure

## Read-only menus still invoke actions
- where: packages/ui/src/components/Bar/BarMenu.tsx:64 (BarMenu)
- scenario: Put the View story's BarMenu under a read-only scope and select Zoom to fit → the row dispatches its registered action even though the menu is documented to open on rows that change nothing. Action settings can likewise dispatch via begin or trigger.
- evidence: read
- severity: medium
- size: function
- cause: held callbacks guard preference writes only
- confidence: sure

## Keyboard reordering loses focus when the moved cell folds into More
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:78 (useBarReorderKeys)
- scenario: In a tight overflow bar with two visible reorderable controls, a wider first control can move after the narrower second control and fold when the host reapplies order or remeasures. Its focused DOM node disappears and the refocus lookup finds no visible unit → focus falls out of the toolbar instead of moving to the More button that now provides access to that control.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: function
- cause: refocus only looks for an inline unit
- confidence: likely

## Disabled bars still reorder through their keyboard and pointer handlers
- where: packages/ui/src/components/Bar/Bar.tsx:102 (Bar)
- scenario: Set disabled on a reorderable bar of focusable controls, or turn it off while a modified drag is already moving a cell → the root still installs reorder handlers and can call onReorder. The hold for the controls does not gate the root's order mutation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarReorder.ts, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: reorder enablement only tests callback presence
- confidence: sure

## Menu overflow removes cells that already fit on wrapped lines
- where: packages/ui/src/components/Bar/BarLine.tsx:41 (BarLine)
- scenario: Put four 60px controls in a 150px-wide bar with wrap and overflow="menu" → flex can lay them out on two lines, but the overflow hook compares their combined widths against one line and sends the tail to More. The public wrap contract says the cells take another line.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts
- size: design
- cause: one-line fitting used for wrapped layouts
- confidence: sure

## Overflow-menu dividers disappear on a column of ordinary controls
- where: packages/ui/src/components/Bar/Bar.module.css:140 (.menu > .divider)
- scenario: Open More on a divided bar with two ordinary buttons in the folded suffix → the separator remains in the DOM but has auto width, no content and no stretch in the flex-start column, so it paints at zero width.
- evidence: read
- severity: low
- size: line
- cause: horizontal separator inherits a non-stretching alignment
- confidence: sure

## A narrower sidebar cap can leave a wide field upright
- where: packages/ui/src/components/Bar/useTurnToFit.ts:29 (useTurnToFit)
- scenario: Change the host class or theme so a vertical bar's --bar-side-max shrinks below the width of an already mounted text field → the max-content field can retain the same border box, so its observer never reruns and the field sticks out instead of turning.
- evidence: read
- severity: medium
- size: function
- cause: the observer ignores changes to the bar supplying the cap
- confidence: sure

## Reorder marks can survive on a unit removed during a drag
- where: packages/ui/src/components/Bar/useBarReorder.ts:98 (unitDrag)
- scenario: Start dragging a marked control, hide it with a preference condition before release, then release → the captured units still contain the removed control, and the end handler can emit an order based on a layout and target no longer drawn. For example, hiding an intervening control lets the stale midpoint still set the landing gap.
- evidence: read
- severity: medium
- size: function
- cause: drag snapshots DOM units and midpoints until release
- confidence: sure

## Shortcut announcements omit the moved unit's actual position in the saved order
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:125 (useBarReorderKeys)
- scenario: With schema order A, B, C, D and B hidden, Alt+Right on A moves it after C using the full list B, C, A, D → the live region says 2 of 3 even though it landed third of four in the container order being changed.
- evidence: read
- severity: low
- size: function
- cause: announcement indexes the visible projection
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
