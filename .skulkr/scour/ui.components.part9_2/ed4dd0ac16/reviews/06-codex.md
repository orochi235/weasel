## A filtered stack can forget the member selected while only one member was visible
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Filter a shape stack to Ellipse, select Ellipse, then select Hand and restore the full stack. The stack shows its previous member or the first shape instead of Ellipse because the singleton reached the rail as a standalone tool and never updated stack memory.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx
- size: function
- cause: singleton loses stack identity
- confidence: sure

## Removed stacks leave permanent entries in rail memory
- where: packages/ui/src/components/ToolRail/stackMemory.ts:17 (useStackMemory)
- scenario: Keep an editor rail mounted while switching between documents that supply their own tool stacks with document-specific IDs. Activating a member of each new stack adds an entry, and removing the document's stacks never releases it.
- evidence: read
- severity: low
- size: function
- cause: memory never prunes removed stack IDs
- confidence: sure

## An open stack menu shows outdated choices after the stack changes
- where: packages/ui/src/components/ToolRail/RailStack.tsx:39 (RailStack)
- scenario: Open a three-member shape stack, then hide one member through a mode or include change. The menu still shows the removed tool as enabled and clicking it silently does nothing. Likewise, restoring a member while the menu is open leaves it unavailable until reopening.
- evidence: read
- severity: medium
- size: function
- cause: entries are snapshotted on open
- confidence: sure

## A tool carry can drop after the originating tool becomes unavailable
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:42 (useToolCarry)
- scenario: Start carrying a tool, then have the host disable the palette or change its mode so the tool is hidden before release. The mounted palette keeps the carry alive and still offers the payload to a matching canvas.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx
- size: function
- cause: cancellation tracks only palette teardown
- confidence: sure

## A rail's arrow navigation stops on tools documented as skipped
- where: packages/ui/src/components/ToolRail/ToolRail.tsx:45 (ToolRail)
- scenario: In the Disabled rail story, press ArrowDown on Select. Focus moves to the locked Pen because the rail uses the roving hook's default stop policy. The documented toolbar behavior for reason-held buttons is to pass over them.
- evidence: read
- severity: low
- size: line
- cause: default roving policy
- confidence: sure

## Valid CSS comments can hide an accent reference from cycle detection
- where: packages/ui/src/components/accentFamily.ts:27 (readsAccent)
- scenario: Supply a CSS tint containing var(/* inherited */ --wzl-accent) to a tinted stance surface. CSS accepts the reference, but the matcher misses it, so the surface derives its own accent from a tint that reads that same accent and both become invalid.
- evidence: read
- severity: low
- size: function
- cause: variable matcher ignores CSS comment syntax
- confidence: likely

## A disabled stack member can still receive drag handlers
- where: packages/ui/src/components/ToolRail/RailStack.tsx:84 (RailStack)
- scenario: Keep the active stack member on the face when that member becomes disabled but another member remains enabled. Drag the face. The trigger stays enabled for menu access and forwards the disabled member's drag handler, whereas the same member rendered as a standalone button is inert.
- evidence: read
- severity: medium
- size: function
- cause: stack availability also gates member handlers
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
