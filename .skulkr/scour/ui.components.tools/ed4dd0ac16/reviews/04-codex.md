## A sub-threshold palette press can still drop on the canvas
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)
- scenario: Press a carry-enabled tool near an adjacent canvas and release just across the boundary within the configured drag slop. A matching canvas binding can accept a drop even though this is still a click by the palette's rules.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/carry/carry.ts
- size: design
- cause: slop gates the ghost and click suppression but the carry dispatches immediately, including a surface hit test and drop before the source's end callback
- confidence: sure

## Dragging from an iframe palette can still activate the tool on release
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:45 (useToolCarry)
- scenario: Portal a palette into a same-origin iframe, drag beyond slop on a carry-enabled button and release while the button has pointer capture. The release click in the iframe still reaches the button. Its suppression listener was installed on the parent window.
- evidence: read
- severity: medium
- fix: same as where
- size: line
- cause: global window used instead of the source element's window
- confidence: sure

## Missing stack IDs accumulate for the lifetime of the development page
- where: packages/ui/src/components/ToolPalette/stacks.ts:55 (warnStacks)
- scenario: Repeatedly open generated tool configurations whose stack IDs include tools unavailable in the current registry. Every new missing ID stays in the module-level set even after the corresponding palettes unmount.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx
- size: function
- cause: unbounded module-level warning deduplication
- confidence: sure

## An open stack menu can activate a member that the rail has since disabled or removed
- where: packages/ui/src/components/ToolRail/RailStack.tsx:37 (RailStack)
- scenario: Open a stack with three tools and change modes so one of its tools becomes ineligible while the other two remain available. The already-open menu still lists the old row as enabled and invokes its captured onPress when selected. Removing the tool from the registry can also leave a row whose onPress targets an unknown ID.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: menu entries and callbacks are snapshotted on open with no update as stack props change
- confidence: sure

## Grid arrow navigation uses the wrong rows when slots occupy cells
- where: packages/ui/src/components/ToolRail/ToolRail.tsx:43 (ToolRail)
- scenario: In a two-column run with A, a slot rendering one control, B, and C, B is directly below A. ArrowDown from A lands on C because the roving grid packs only the rail buttons and treats A and B as the first row.
- evidence: read
- severity: medium
- fix: packages/ui/src/useRovingTabIndex.ts
- size: function
- cause: grid navigation omits cells occupied by slots
- confidence: sure

## An empty conditional fragment keeps the tool options strip visible
- where: packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:50 (ToolOptionsBar)
- scenario: Render the bar without a schema and pass a fragment containing conditional controls, all currently false. React counts the fragment itself as a child, so the empty fixed-height strip remains when the controls disappear.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: Children.toArray does not inspect fragment contents
- confidence: sure

## Omitting an option value shows its schema default despite the bar's unset contract
- where: packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:25 (ToolOptionsBarProps)
- scenario: Supply a number leaf with default 12 and leave its path out of values. The control displays 12 because PrefsBar calls prefValueOrDefault, while the ToolOptionsBar prop documentation tells callers omission leaves the control unset.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: the wrapper's documented value semantics disagree with the renderer
- confidence: sure

## Canceling a drag with Escape can activate the tool when the mouse is released
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:47 (useToolCarry)
- scenario: Press a carry-enabled tool, move past slop while staying inside the button, press Escape, then release on the same button. Escape cancels the pointer session and clears the ghost. The release can still click the button and select the tool or open its stack menu.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: click suppression is armed only on completed carries
- confidence: likely

## Two simultaneous tool carries display one another's ghosts
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:39 (useToolCarry)
- scenario: Start carries on two different palette buttons with two fingers. Once the first ghost appears, moving the second finger moves the first tool's ghost instead of showing the second tool. Releasing either finger removes the ghost even if the other carry is still active.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: independent pointer sessions share a single ghost without tracking its owner
- confidence: sure

## A stack forgets its last used tool after filtering temporarily leaves one member
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Use Ellipse in a Rect/Ellipse stack, switch to Hand, then change to a mode that shows Rect but hides Ellipse. On returning to the original mode with Hand still active, the stack face shows Rect instead of the last used member, Ellipse.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx, packages/ui/src/components/ToolRail/items.ts, packages/ui/src/components/ToolRail/RailStack.tsx
- size: design
- cause: replacing the stack with a lone button unmounts the component that stores its last member
- confidence: sure

## A long unbroken string can render outside the tooltip bubble
- where: packages/ui/src/components/Tooltip/Tooltip.module.css:12 (.tooltip)
- scenario: Use a long underscore-separated identifier as the tooltip description. The bubble is capped at 260 pixels but the text has no wrap opportunity and spills past its border, potentially beyond the viewport even when the bubble fits.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: the width cap has no matching overflow wrapping rule
- confidence: likely

## Files read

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
packages/ui/src/components/Tooltip/Focusable.tsx
packages/ui/src/components/Tooltip/Tooltip.module.css
packages/ui/src/components/Tooltip/Tooltip.stories.tsx
<!-- done: 11 findings, files read: 21 -->
