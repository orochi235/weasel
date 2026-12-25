## Filtering a stack down to one tool loses the last-used member
- where: packages/ui/src/components/ToolPalette/stacks.ts:27 (placeSlots)
- scenario: Filter a Rect/Ellipse stack to Ellipse alone, select Ellipse, then select Hand before restoring the filter. The restored stack shows Rect or its old remembered face because the rail received Ellipse as a standalone button and never recorded its selection for the stack.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolRail/stackMemory.ts
- size: function
- cause: singleton stack identity discarded before rail processing
- confidence: sure

## Changing eligible modes does not cancel a tool already being carried
- where: packages/ui/src/components/ToolPalette/ToolPalette.tsx:150 (ToolPaletteRail)
- scenario: Start carrying an eligible tool, then change mode while the pointer is held so the tool is disabled or hidden. Releasing over a canvas that accepts the payload can still drop it because the live carry is only canceled when the entire palette component unmounts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/useToolCarry.tsx
- size: function
- cause: carry lifetime tied to palette mount
- confidence: likely

## A disabled stack member still receives drag handlers
- where: packages/ui/src/components/ToolRail/RailStack.tsx:84 (RailStack)
- scenario: A ToolRail stack shows a member with disabled true and onDragStart while another member is enabled. Dragging the face invokes the disabled member's callback because the shared button is enabled for menu access and takes the face's drag handlers unconditionally. The menu should remain available while the disabled member stays inert.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolRail/RailStack.tsx
- size: line
- cause: shared trigger availability gates member-specific gestures
- confidence: sure

## A carry payload is evaluated during render and again on press
- where: packages/ui/src/components/ToolPalette/ToolPalette.tsx:134 (ToolPaletteRail)
- scenario: A host uses carryTool to supply a payload from current writable canvas state and returns null when that state disallows a carry. If that state changes without rerendering the palette, the render-time result fixes whether the button has a pointer handler and whether the browser can start a native drag. A newly available payload can be missed entirely, or a newly unavailable payload can leave neither drag path available.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/useToolCarry.tsx
- size: design
- cause: drag source selection and payload acquisition sample different states
- confidence: sure

## Returning a zoom drag to its starting endpoint restores an out-of-range value on commit
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:43 (trackPart)
- scenario: The canvas is at 800% and the host narrows the control's maximum to 400%. Drag left to a lower zoom, then back to the 400% end and release. The write path emits 800% because the endpoint equals the clamped starting coordinate. A completed drag to the maximum should set 400%, with exact starting zoom reserved for cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ZoomControl/ZoomControl.tsx
- size: function
- cause: clamped starting coordinate used to infer rollback
- confidence: sure

## Changing the zoom range mid-drag can commit outside the new range
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:70 (ZoomControl)
- scenario: Start a slider drag with a maximum of 800% and preview 600%. Narrow the maximum to 400% with the pointer still down, then release without moving it. The in-progress edit was created with the old range and the slider can finish with its last preview, committing 600% while the control displays 400%.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ZoomControl/ZoomControl.tsx
- size: function
- cause: active edit captures the old endpoints
- confidence: likely

## A tooltip treats other elements sharing its description as its trigger
- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:12 (focusOnTrigger)
- scenario: A focusable control elsewhere in the editor reuses the open tooltip's id in aria-describedby, as HTML allows for shared descriptions. Escape there closes the tooltip and is stopped at the document, so the editor cannot use it to cancel its own edit. The contract reserves that behavior for Escape on the tooltip trigger itself.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: description association substituted for trigger identity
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
