## A filtered stack forgets the tool activated while it was collapsed
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Use Ellipse, enter a mode that hides all but Rectangle in the Shapes stack, activate Rectangle, then switch to Hand before restoring the full stack. The restored stack shows Ellipse as last used because the rail saw Rectangle only as an independent button. It should show Rectangle.
- evidence: read
- severity: medium
- size: function
- cause: stack identity discarded for a singleton
- confidence: sure

## A live rail retains history for every removed stack ID
- where: packages/ui/src/components/ToolRail/stackMemory.ts:17 (useStackMemory)
- scenario: Keep a rail mounted while loading user-defined tool collections with fresh IDs, activating a stack member in each collection. Each retired stack ID remains in the map indefinitely, even after its collection is gone.
- evidence: read
- severity: low
- size: design
- cause: stack memory has no retirement policy
- confidence: sure

## Returning the slider to its starting endpoint can commit an out-of-range zoom
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:43 (trackPart)
- scenario: Narrow max to 4 while zoom is 8, then drag the thumb away from its displayed 400% position and back to 400% before releasing. The ordinary write restores and can commit 8. The endpoint should select 4, with 8 reserved for rollback on cancellation.
- evidence: read
- severity: medium
- size: function
- cause: endpoint writes share the cancellation translation
- confidence: sure

## An open stack menu keeps rows from before a mode or tool change
- where: packages/ui/src/components/ToolRail/RailStack.tsx:39 (RailStack)
- scenario: Open a Shapes stack, then change modes so Ellipse is disabled but Rectangle remains eligible. The menu still offers Ellipse as enabled and selecting it does nothing. The open row should update its availability and reason as the mode changes.
- evidence: read
- severity: medium
- size: function
- cause: menu entries are only built on opening
- confidence: sure

## A disabled stack face can still start a custom drag
- where: packages/ui/src/components/ToolRail/RailStack.tsx:84 (RailStack)
- scenario: Give a ToolRail stack a remembered member with disabled=true and a drag handler, and keep another member enabled. The button stays enabled to open the menu, but also forwards the disabled member's pointer and drag callbacks. The menu should remain reachable without starting that member's drag.
- evidence: read
- severity: medium
- size: line
- cause: member drag access uses the whole stack's enabled state
- confidence: sure

## A carry can still drop a tool after the palette is disabled
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:49 (useToolCarry)
- scenario: Start carrying a shape, then disable the still-mounted palette when the workspace becomes unavailable. Release over a canvas accepting the payload. The existing session can still drop the shape because only palette unmount cancels it. The disabled palette should withdraw the carry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx
- size: function
- cause: live carries are independent of current source access
- confidence: sure

## Escape's click suppressor outlives a palette removed during the press
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:72 (useToolCarry)
- scenario: Start carrying a tool, press Escape without releasing the pointer, and close the palette. The replacement pointer session keeps its document and window listeners until another pointer event or blur, because the unmount cleanup tracks only carries and the canceled carry has already removed itself. The replacement session should be torn down with its owner.
- evidence: read
- severity: low
- size: function
- cause: replacement pointer session is untracked
- confidence: sure

## Shortcut tooltips interpret ordinary button names as Markdown
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:37 (tooltipContent)
- scenario: Set a button's ariaLabel to the name of a layer called `[draft](backup)` and give the button a shortcut. The default tooltip renders only `draft` followed by the shortcut because Tooltip treats the generated string as Markdown and reduces links to their labels. The generated tooltip should preserve the button's literal name.
- evidence: read
- severity: low
- size: line
- cause: plain name interpolated into Markdown content
- confidence: sure

## Closed select navigation stops at an initially disabled last option
- where: packages/ui/src/components/heldItem.ts:76 (pastHeld)
- scenario: Start a closed select with no selection and a disabled last option. On the previous-option key, React Aria proposes that last option. The fallback always scans forward from a null selection and finds nothing, even when the penultimate option is enabled. It should follow the actual keyboard direction.
- evidence: read
- severity: medium
- size: function
- cause: direction inferred from a missing selection
- confidence: likely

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

<!-- done: 9 findings, files read: 47 -->
