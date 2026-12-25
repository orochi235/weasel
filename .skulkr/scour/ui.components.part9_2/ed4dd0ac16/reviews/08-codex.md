## A stack forgets activations made while only one member is visible
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Use Ellipse from a Rect/Ellipse stack, then enter a mode that hides Ellipse. Select Rect while it is the only visible member and switch to Hand before leaving the mode. When both shapes return, Ellipse is still the face. The palette sent Rect to the rail as a standalone item, so the rail never recorded it as the most recently active stack member.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolRail/stackMemory.ts
- size: function
- cause: single-member stack identity discarded before memory sees it
- confidence: sure

## Hiding every tool resets stack memory
- where: packages/ui/src/components/ToolPalette/ToolPalette.tsx:155 (ToolPaletteRail)
- scenario: Use Ellipse, switch to another toolbar's Hand, then enter a mode that hides every item in the drawing palette. On leaving the mode the Rect/Ellipse stack shows its first member, Rect. Keeping the palette mounted should preserve its last-used face while its contents are hidden.
- evidence: read
- severity: medium
- size: function
- cause: empty item list unmounts the rail that owns stack history
- confidence: sure

## An Escape-canceled carry leaves a pointer session after the palette unmounts
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:72 (useToolCarry)
- scenario: Hold a carry source, press Escape, then remove the palette before releasing the pointer. The carry is removed from the cleanup set and the replacement session remains registered on the document and window. Releasing after unmount can still arm a window click suppressor. Teardown should dispose of the replacement listeners too.
- evidence: read
- severity: low
- size: function
- cause: replacement pointer session is outside unmount cleanup
- confidence: sure

## An open stack menu displays stale availability and membership
- where: packages/ui/src/components/ToolRail/RailStack.tsx:47 (RailStack)
- scenario: Open a three-member stack and change the mode so one member becomes disabled or hidden while two remain available. The open menu still draws the old entry as actionable, but choosing it silently does nothing because runLive checks the new members. A member that becomes available can likewise remain blocked by its old disabled row. The menu should reflect the same live state its actions consult.
- evidence: read
- severity: medium
- size: function
- cause: menu entries snapshotted at opening
- confidence: sure

## Stack history retains entries for every removed stack
- where: packages/ui/src/components/ToolRail/stackMemory.ts:16 (useStackMemory)
- scenario: Keep a ToolRail mounted while switching between documents that contribute their own tool stacks with distinct IDs. Activate a stack in each document. The map retains the ID and member of every visited stack for the lifetime of the rail, even after the document that supplied it is closed. History needs a retention policy that still preserves temporarily filtered stacks.
- evidence: read
- severity: low
- size: design
- cause: stack memory only inserts or replaces entries
- confidence: sure

## The long-content tooltip story has no trigger and stays closed
- where: packages/ui/src/components/Tooltip/Tooltip.stories.tsx:46 (LongContent)
- scenario: Open LongContent in the story explorer. It supplies only children to Tooltip, which defaults to closed without a trigger. There is no help bubble to inspect for wrapping. Reusing Basic's render would provide the trigger.
- evidence: read
- severity: low
- size: line
- cause: story omits the trigger render
- confidence: sure

## Tooltip Escape handling delays unrelated propagation stops
- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:48 (holdEscape)
- scenario: While a tooltip is open away from keyboard focus, a document capture handler calls stopPropagation to consume Escape and a later document listener checks cancelBubble before acting. A normal stop is immediately visible to the later listener on the same document. The patched method only increments a counter, so that listener can see false and act before the helper restores the stop.
- evidence: read
- severity: medium
- size: design
- cause: interception defers the event's propagation flag
- confidence: sure

## Files read
packages/ui/src/components/ToggleChips/index.ts
packages/ui/src/components/ToolGroup/ToolGroup.module.css
packages/ui/src/components/ToolGroup/ToolGroup.stories.tsx
packages/ui/src/components/ToolGroup/ToolGroup.tsx
packages/ui/src/components/ToolGroup/index.ts
packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.stories.tsx
packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx
packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.module.css
packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.stories.module.css
packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.stories.tsx
packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx
packages/ui/src/components/ToolOptionsBar/index.ts
packages/ui/src/components/ToolPalette/ToolPalette.module.css
packages/ui/src/components/ToolPalette/ToolPalette.stories.module.css
packages/ui/src/components/ToolPalette/ToolPalette.stories.tsx
packages/ui/src/components/ToolPalette/ToolPalette.tsx
packages/ui/src/components/ToolPalette/index.ts
packages/ui/src/components/ToolPalette/order.ts
packages/ui/src/components/ToolPalette/stacks.ts
packages/ui/src/components/ToolPalette/useToolCarry.tsx
packages/ui/src/components/ToolRail/RailStack.tsx
packages/ui/src/components/ToolRail/ToolRail.module.css
packages/ui/src/components/ToolRail/ToolRail.stories.tsx
packages/ui/src/components/ToolRail/ToolRail.tsx
packages/ui/src/components/ToolRail/index.ts
packages/ui/src/components/ToolRail/items.ts
packages/ui/src/components/ToolRail/stackMemory.ts
packages/ui/src/components/Tooltip/Focusable.tsx
packages/ui/src/components/Tooltip/Tooltip.module.css
packages/ui/src/components/Tooltip/Tooltip.stories.tsx
packages/ui/src/components/Tooltip/Tooltip.tsx
packages/ui/src/components/Tooltip/buttonTooltip.tsx
packages/ui/src/components/Tooltip/escapePassesThrough.ts
packages/ui/src/components/Tooltip/index.ts
packages/ui/src/components/ZoomControl/ZoomControl.module.css
packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx
packages/ui/src/components/ZoomControl/ZoomControl.tsx
packages/ui/src/components/ZoomControl/index.ts
packages/ui/src/components/accentFamily.ts
packages/ui/src/components/appearance.ts
packages/ui/src/components/appearanceIcons.ts
packages/ui/src/components/checker.module.css
packages/ui/src/components/heldItem.ts
packages/ui/src/components/inkOn.module.css
packages/ui/src/components/listOption.ts
packages/ui/src/components/toggleLabel.module.css
packages/ui/src/components/toggleModifiers.ts

<!-- done: 7 findings, files read: 47 -->
