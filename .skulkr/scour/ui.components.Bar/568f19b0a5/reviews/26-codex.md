## Reorder overwrites a control's updated keyboard shortcut
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:86 (useBarReorderKeys)
- scenario: A keyed button advertises Control+S and then changes to Control+Shift+S when the bar rerenders. The layout effect restores Control+S alongside the reorder keys. Disabling reorder also restores that stale value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: cached original shortcut never refreshed
- confidence: sure

## An unkeyed control in a nested reorderable bar can move the outer bar's item
- where: packages/ui/src/components/Bar/useBarReorder.ts:25 (ownUnitAt)
- scenario: Give an outer bar reorderable items A and B, and put a reorderable inner bar with an unkeyed button inside A. Alt+Right on that button moves A in the outer bar. Both closest searches return A because there is no intervening unit, even though the inner root should own the gesture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarReorder.ts
- size: function
- cause: nested boundaries inferred from nearest unit identity
- confidence: sure

## Keyboard reorder reports a successful move when the host declines it
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:125 (useBarReorderKeys)
- scenario: A controlled bar lets a host reject moves that would put a pinned item second. Alt+Right on that item calls the host, leaves it first, and still announces “2 of 3.”
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: announcement computed from proposed order
- confidence: sure

## A read-only BarMenu still runs action rows
- where: packages/ui/src/components/Bar/BarMenu.tsx:64 (BarMenu)
- scenario: Render the View menu schema from the story in a read-only scope with real zoom actions. The preference writer is gated, but selecting Zoom to fit still calls registry.trigger. The component promises a menu whose rows change nothing under read-only.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: hold applied only to preference writes
- confidence: sure

## A curved bar's internal measurement keys collide with ordinary child keys
- where: packages/ui/src/components/Bar/BarAlong.tsx:33 (barKeyOf)
- scenario: Render a curved bar with a label lead and a button keyed “data-bar-lead”. Both elements write into the same width entry. A wide lead and narrow button then consume the button's width twice, placing the following buttons too close and potentially underestimating overflow.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: internal and user keys share a namespace
- confidence: sure

## An explicit item ID can collide with the generated key of an unkeyed control
- where: packages/ui/src/components/Bar/barItems.tsx:58 (lineItems)
- scenario: Render a Bar.Item with id ".1" followed by an unkeyed button. Both cells get key ".1" with no duplicate warning, so React sees duplicate sibling keys and the overflow cache measures both cells using whichever width was written last.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: function
- cause: slot keys share the explicit ID namespace
- confidence: sure

## Textarea popover drops the field's disabled reason
- where: packages/ui/src/components/Bar/BarField.tsx:65 (BarField)
- scenario: Render a disabled Notes textarea with disabledReason="The document is locked". BarField passes disabled to the popover trigger without its reason. The field carrying the reason is inside the closed popover, so the user cannot focus the trigger to discover why it is disabled.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarField.tsx
- size: line
- cause: disabledReason omitted from trigger props
- confidence: sure

## Oversized framed horizontal bars can overflow their host instead of scrolling
- where: packages/ui/src/components/Bar/Bar.module.css:34 (.framed)
- scenario: Use the Scroll story with its resizable flex host and shrink it below the cells' total width. The horizontal bar inherits flex: none and has no width cap, so it keeps its full contents width. The host clips the far cells and the bar's scrollbar has no overflow to scroll.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css
- size: line
- cause: horizontal scroll container has no constraint in a flex row
- confidence: sure

## Menu overflow removes cells that already fit on a wrapped bar
- where: packages/ui/src/components/Bar/BarLine.tsx:41 (BarLine)
- scenario: Give a horizontal bar wrap and overflow="menu" in a narrow host with room for two lines of buttons. CSS wraps the cells, but the hook sums all widths against one line and replaces the second line with More even though those cells fit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/useBarOverflow.ts
- size: design
- cause: one-line overflow capacity applied to wrapped layout
- confidence: sure

## A scaled ancestor changes which vertical fields turn sideways
- where: packages/ui/src/components/Bar/useTurnToFit.ts:24 (useTurnToFit)
- scenario: Scale a vertical bar and its contents up with a transform. A field whose upright layout width fits its bar now reports a larger bounding rect while the bar's computed width cap remains in layout pixels. The field turns sideways even though its upright layout still fits.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useTurnToFit.ts
- size: function
- cause: screen-space width compared with a layout-space cap
- confidence: sure

## Changing a story argument resets the row and bar comparison
- where: packages/ui/src/components/Bar/BarField.stories.tsx:64 (RowBesideBar)
- scenario: Edit Title in the comparison, then change a story argument such as disabled. The render function creates a different Matrix component type, so React unmounts the fields and starts again with Untitled instead of preserving the edited title.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarField.stories.tsx
- size: function
- cause: component type recreated by story render
- confidence: sure

## A labelled BarGroup announces its first control when the whole group moves
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:48 (nameOf)
- scenario: Start with the Clipboard group from the Groups story, give it a key, and reorder it from Paste. The live region announces “Cut” because nameOf descends into the group wrapper to the first button. The item that moved is Clipboard and Cut did not move within it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: group identity discarded when deriving announcement
- confidence: sure

## A single-cell bar asks its dock to reserve the full cell even after it can fold
- where: packages/ui/src/components/Bar/useBarOverflow.ts:97 (useBarOverflow)
- scenario: Put one wide field in a menu-overflow bar in a dock beside other bars. Its More button can replace the field, but least continues to use the field's width even after More is measured. The dock reserves the larger width to the detriment of its neighboring bars.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useBarOverflow.ts
- size: line
- cause: More width excluded for a single item
- confidence: likely

## Drag keeps stale sibling centers after the bar wraps or resizes
- where: packages/ui/src/components/Bar/useBarReorder.ts:86 (unitDrag)
- scenario: Begin a reorder on a wrapped bar, then narrow the host enough that a sibling moves to the next row while the pointer is held. Pointer positions are projected against the current row bands, but the sibling centers and order were captured before the reflow. The insertion mark and committed gap can therefore disagree with the gap under the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarReorder.ts
- size: function
- cause: unit geometry captured only on first move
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

<!-- done: 14 findings, files read: 36 -->
