## A click on a carry-enabled tool can also drop its payload
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)
- scenario: Put a carry-enabled palette over a canvas with a matching carry binding. Press the tool, move a pixel off its edge onto the canvas, and release within the configured drag slop. The carry dispatcher still issues a drop, while the palette leaves the release click unsuppressed. A sub-slop press should only pick the tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/carry/carry.ts
- size: design
- cause: slop gates ghost and click suppression but never gates carry delivery
- confidence: sure

## Carry release clicks are suppressed in the wrong window for embedded palettes
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:45 (useToolCarry)
- scenario: Render the palette via a React portal into an iframe and drag a tool past slop. The pointer session uses the source document, but the click suppressor attaches to the outer window. A release click dispatched to the captured button in the iframe can still activate the tool or open its stack.
- evidence: read
- severity: low
- size: line
- cause: global window used instead of the source element's window
- confidence: sure

## Development stack warnings retain arbitrary missing ids for the lifetime of the page
- where: packages/ui/src/components/ToolPalette/stacks.ts:48 (warnStacks)
- scenario: In development, open and close editors whose document-defined stacks reference fresh ids for tools that are no longer installed. Every missing id stays in the module-level set after the editor closes, so memory grows with the number of distinct missing ids seen.
- evidence: read
- severity: low
- size: function
- cause: unbounded module-level warning cache
- confidence: sure

## Canceling a tool carry with Escape can still select the tool
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:47 (useToolCarry)
- scenario: Start dragging a tool, move past slop while still within its button, press Escape with the pointer held, then release on that button. Cancel clears the ghost and closes the pointer session before the release. The resulting same-button click activates the tool, though the canceled drag should neither drop nor select.
- evidence: read
- severity: medium
- size: function
- cause: cancellation drops release-click tracking
- confidence: likely

## An open stack menu can still run a tool that became disabled
- where: packages/ui/src/components/ToolRail/RailStack.tsx:50 (RailStack)
- scenario: Open a stack with several enabled tools and let an external state change disable one member while the menu is open. The menu retains the original enabled row and its original onPress callback. Choosing that row can still run the disabled tool even though reopening the menu would show it disabled. The same path can invoke a removed member or let a menu opened before the rail was disabled remain actionable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx, packages/ui/src/components/ToolRail/ToolRail.tsx
- size: design
- cause: open menu keeps a snapshot of member availability and callbacks
- confidence: sure

## Grid arrow navigation compresses away cells occupied by slots
- where: packages/ui/src/components/ToolRail/ToolRail.tsx:43 (ToolRail)
- scenario: In one two-column run, render A, a slot returning a span, B, and C. The browser draws A and the span on the first row and B and C on the second. Roving navigation counts only A, B, and C, so ArrowDown from A follows the compressed grid to C instead of B directly below it.
- evidence: read
- severity: medium
- fix: packages/ui/src/useRovingTabIndex.ts
- size: design
- cause: navigation calculates rows from focus targets instead of grid cells
- confidence: sure

## A temporarily filtered stack forgets its last used tool
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Choose Ellipse from a Rect and Ellipse stack, then activate Select. Temporarily filter Ellipse out with include, leaving only Rect, and restore the filter. The restored stack shows Rect because the single-member transition unmounted the component storing Ellipse. The stack promises to keep showing its last used member when that member is available.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolRail/ToolRail.tsx, packages/ui/src/components/ToolRail/RailStack.tsx, packages/ui/src/components/ToolRail/items.ts
- size: design
- cause: stack history lives in a component discarded by visibility changes
- confidence: sure

## The command story marks Grid as a second current tool
- where: packages/ui/src/components/ToolRail/ToolRail.stories.tsx:36 (Demo)
- scenario: In WithCommand, leave Select selected and toggle Grid on. The story passes active for both, and the palette form of ActionButton emits aria-current for both and no aria-pressed state for Grid. The example's command should announce its own on/off state while Select remains the current tool.
- evidence: read
- severity: low
- size: function
- cause: independent toggle demonstrated with the tool-selection prop
- confidence: sure

## Long unbroken tooltip text spills out of its bubble
- where: packages/ui/src/components/Tooltip/Tooltip.module.css:12 (.tooltip)
- scenario: Display a tooltip naming a long unbroken filename or identifier wider than 260px. The box is capped but the text has no break rule, so it extends past the bubble and can cross the viewport edge even when the bubble itself is positioned inside the viewport.
- evidence: read
- severity: low
- size: line
- cause: width cap without wrapping for unbroken text
- confidence: sure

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

<!-- done: 9 findings, files read: 21 -->
