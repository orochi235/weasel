## Filtering a palette stack to one tool loses that tool’s place in the stack’s history
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Start with a Rectangle/Ellipse stack, filter it to Ellipse, click Ellipse, switch to Select, and restore the full stack. The rail was given an ordinary Ellipse button during the filtered interval, so useStackMemory never recorded Ellipse and the restored stack can show Rectangle instead of the last used tool.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx
- size: function
- cause: singleton stacks lose their stack identity before reaching the rail
- confidence: sure

## A mounted rail retains the history of every stack it has ever shown
- where: packages/ui/src/components/ToolRail/stackMemory.ts:21 (useStackMemory)
- scenario: Reuse a rail for successive documents with document-specific stack IDs, activating a tool in each. Each document adds entries to the map indefinitely, including permanently deleted stacks.
- evidence: read
- severity: low
- fix:
- size: design
- cause: stack memory has no eviction or reset boundary
- confidence: sure

## An enabled stack can invoke a disabled face’s drag callbacks
- where: packages/ui/src/components/ToolRail/RailStack.tsx:84 (RailStack)
- scenario: The active member becomes disabled while a sibling remains enabled. The stack correctly remains operable to offer the sibling, but pressing or dragging its face still calls the disabled member’s onPointerDown or onDragStart. The individual button would block those handlers and the menu already blocks the disabled member’s onPress.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stack-level availability is used for member-level pointer actions
- confidence: sure

## Carry payload factories run during render and can disagree with the eventual press
- where: packages/ui/src/components/ToolPalette/ToolPalette.tsx:134 (ToolPaletteRail)
- scenario: A carryTool callback creates a fresh insertion payload, for example one with an allocated node ID, or returns null when the current destination is unavailable. Rendering calls the factory for every enabled tool and discards the payload. A later press calls it again, so availability can change without the button gaining or losing its native drag handler.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/useToolCarry.tsx
- size: design
- cause: payload creation doubles as a render-time capability test
- confidence: sure

## A drag back to the zoom endpoint restores an out-of-range value on commit
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:43 (trackPart)
- scenario: With zoom 12 after max shrinks to 8, the thumb displays 800%. Drag down and back to the right endpoint and release. The endpoint has the same track coordinate as the clamped start, so the edit writes 12 where the selected endpoint is 8. The exact starting value should be restored only on cancellation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the projection confuses editing the endpoint with rolling back
- confidence: sure

## Disabling a palette during a carry still allows the tool to drop
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:42 (useToolCarry)
- scenario: Start dragging a palette tool, then disable the palette or change the mode so that tool is ineligible before releasing over the canvas. The carry continues using the payload from pointer-down and still drops it because the live carries are canceled only on unmount. Even hiding the last eligible tool leaves ToolPaletteRail mounted to draw the ghost.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx
- size: design
- cause: carry lifetime is independent of source eligibility
- confidence: sure

## Escape leaves a carry cleanup session outside the palette’s teardown
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:72 (useToolCarry)
- scenario: Start a carry, press Escape with the pointer held, then remove the palette before releasing. The canceled carry is deleted from live and its replacement pointer session is untracked. The palette’s cleanup cannot remove that session, and a later pointer release can still arm click suppression after the source is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Escape creates an unowned follow-up pointer session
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
