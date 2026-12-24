## Duplicate keys inside one array get the same fallback key
- where: packages/ui/src/components/Bar/barItems.tsx:40 (flatChildren)
- scenario: Render three mapped controls with the same key in one array, as can happen when a caller keys by a display name. Both later children fall back to the same slot path because that path includes their repeated key and omits their index. React still gets duplicate keys and the overflow measurements for the two cells overwrite each other. The documented fallback should give each later child a distinct slot.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: keyed path used as positional fallback
- confidence: sure

## A bar treats iterable children as one cell
- where: packages/ui/src/components/Bar/barItems.tsx:38 (flatChildren)
- scenario: Pass a Set of three keyed action buttons as children, which ReactNode accepts and React renders. The bar places the entire Set in one span, so the buttons cannot overflow or reorder individually and divided mode inserts no separators between them.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: traversal only expands arrays and fragments
- confidence: sure

## Read-only BarMenu still executes schema actions
- where: packages/ui/src/components/Bar/BarMenu.tsx:64 (BarMenu)
- scenario: Put the View story's action group inside ReadOnly, with a registered action that changes document state. Opening the menu and activating that action reaches registry.trigger because only onChange is gated. The component promises that read-only menu rows change nothing, including when the hold arrives after opening.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx, packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: action dispatch bypasses the hold
- confidence: sure

## Default opening stalls after an empty menu gains rows without action registration
- where: packages/ui/src/components/Bar/BarMenu.tsx:74 (BarMenu)
- scenario: Mount a default-open menu whose only flag is hidden until asynchronously loaded preferences satisfy its show condition. The first attempt finds no entries. Updating values makes the flag available on a manual open, but the pending automatic open never retries unless the action registry or disabled state changes.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: pending open observes registration but misses menu input changes
- confidence: sure

## Wrapped bars send second-row cells to More while there is room to wrap
- where: packages/ui/src/components/Bar/BarLine.tsx:41 (BarLine)
- scenario: Give a horizontal bar wrap and overflow="menu", and give its host room for two rows of buttons. The flex layout can display both rows, but the overflow hook sums all button widths and compares them to a single row's width. It folds the second row into More despite the wrap option promising to use another line before overflow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts, packages/ui/src/components/Bar/Bar.tsx
- size: design
- cause: one-line fit rule applied to a wrapped layout
- confidence: sure

## Overflow cannot reconsider a folded cell whose contents become shorter
- where: packages/ui/src/components/Bar/useBarOverflow.ts:76 (useBarOverflow)
- scenario: A bar has a fixed-width first button and a second button initially labeled with a long document name that pushes it into More. Change the second button's label to a short name while keeping its key and the host width. The second button now fits alongside the first, but its saved width can only be replaced by measuring it back on the line, so it stays folded. BarAlong similarly retains measurements by key via useItemLengths.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/BarLine.tsx
- size: design
- cause: no invalidation for folded content changes
- confidence: sure

## Shortcut annotations replace a control's newly declared shortcuts
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:86 (useBarReorderKeys)
- scenario: Keep a keyed Save button mounted in a reorderable bar and change its aria-keyshortcuts from Meta+S to Control+S when the app's shortcut settings change. React writes the new value, then the layout effect writes the originally captured Meta+S plus the reorder shortcuts. Disabling reorder also restores the original shortcut.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: original attribute cached across prop changes
- confidence: sure

## Group reorder shortcuts are absent on later controls that support them
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:85 (useBarReorderKeys)
- scenario: Make the History group from the Groups story a keyed reorder unit. Alt+arrow moves the group with focus on either Undo or Redo, but only Undo advertises the shortcut. If the group's first control is a text field, a later button can move the group and none of its controls advertise the shortcut.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: shortcut annotation only visits the first control
- confidence: sure

## Curved pointer reorder targets invisible controls past the start
- where: packages/ui/src/components/Bar/useBarReorder.ts:87 (unitDrag)
- scenario: Scroll an open curved bar until several keyed controls are wholly past the start. Cmd-drag a visible control slightly past the start. The hidden controls still participate in the midpoint lookup at the start point, so the proposed drop is before the first hidden control. The marker is painted on an invisible wrapper and the release can move the control across hidden siblings.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarAlong.tsx
- size: function
- cause: projected DOM centers include held off-run controls
- confidence: likely

## Turning a vertical field compares scaled width to an unscaled cap
- where: packages/ui/src/components/Bar/useTurnToFit.ts:24 (useTurnToFit)
- scenario: Put a side toolbar under a host scaled to 50%. A field 60 CSS pixels wide in a side bar capped at 44 CSS pixels measures 30 screen pixels and stays upright, spilling out in the scaled view. The fit decision should be the same at either scale.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: mixed screen and layout units
- confidence: sure

## Percentage vertical width caps are read as pixel caps
- where: packages/ui/src/components/Bar/useTurnToFit.ts:19 (useTurnToFit)
- scenario: Set a side bar's max-inline-size to 50% in a 240px host. A 90px upright field fits the 120px bar, but the computed percentage is parsed as 50 and the field turns anyway.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: percentage parsed as absolute length
- confidence: sure

## Removing a button during its drag can put its key back in the reported order
- where: packages/ui/src/components/Bar/useBarReorder.ts:86 (unitDrag)
- scenario: In a reorderable Bar using the documented keysOf fallback, start dragging a keyed button, move it past a neighbor, then let an app state update remove that button before release. The hook retains the first move's unit list and reports an order containing the deleted button. The release should cancel a move whose source has left.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: release trusts a stale unit snapshot
- confidence: sure

## A dock menu reports a scaled minimum width to its row layout
- where: packages/ui/src/components/Bar/useMenuLeast.ts:17 (useMenuLeast)
- scenario: Scale a ToolbarDock ancestor to 50% and squeeze a row containing a BarMenu. The menu reports the screen width of its lead and menu button as the CSS-pixel minimum for the dock. A 120px menu can therefore be allocated 60px of layout space and overlap the next bar. The overflow adjustment also adds unscaled client metrics to that scaled span.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: screen-space span reported as layout length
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

<!-- done: 13 findings, files read: 36 -->
