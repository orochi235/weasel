## Missing tool-option values display schema defaults despite the documented unset state
- where: packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:25 (ToolOptionsBarProps)
- scenario: Supply a number option with default 12 and omit its path from values → the field displays 12 rather than the documented unset state. ToolOptionsBar passes values unchanged to PrefsBar, whose leafCell substitutes the default.
- evidence: read
- severity: low
- size: line
- cause: stale value semantics in prop documentation
- confidence: sure

## A carry can drop before the press clears click slop
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)
- scenario: Press a carry-enabled tool at the edge of a button next to a canvas and release two pixels into the canvas with dragPx set to four → startCarry can dispatch the drop and the captured release can also click the tool. A below-threshold press should only pick the tool. The threshold currently gates only the ghost and click suppression.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/carry/carry.ts
- size: design
- cause: the carry routes before the source's drag threshold is crossed
- confidence: sure

## Canceling a moved carry can still activate the source button
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:47 (useToolCarry)
- scenario: Press a carry-enabled button, move farther than dragPx while staying inside the button, press Escape, and release on the button → cancellation clears the ghost but the ensuing click selects the tool or opens its stack menu. A canceled drag should leave the tool selection and menu alone.
- evidence: read
- severity: medium
- size: function
- cause: only normal completion suppresses the release click
- confidence: sure

## A carry can outlive the palette that started it
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)
- scenario: Start a carry and unmount the palette while the target canvas remains mounted → the hook discards the Carry handle and does not cancel it. If the document session receives pointerup before a lost-capture cancellation, it can still drop the old payload. An unmounted source should end its session.
- evidence: read
- severity: medium
- size: function
- cause: the carry handle is discarded without unmount cleanup
- confidence: likely

## A carry in an iframe suppresses clicks in the wrong window
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:45 (useToolCarry)
- scenario: Portal the palette into a same-origin iframe while its code runs in the parent window, then release a drag over the source button → the iframe's release click can select the tool or open its stack menu because the click listener was installed on the parent window.
- evidence: read
- severity: low
- size: line
- cause: ambient window used for a pointer owned by another document
- confidence: sure

## Temporarily reducing a stack to one visible tool erases its remembered tool
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Choose Ellipse from a Rect/Ellipse stack, switch to a different tool, then change the filter so only Rect is shown in the stack and restore the filter → the stack shows Rect instead of remembering Ellipse. Replacing the stack with a plain button unmounts the state that records its last tool.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx, packages/ui/src/components/ToolRail/RailStack.tsx
- size: design
- cause: stack memory lives in the conditional menu button
- confidence: sure

## Development warnings retain every distinct missing stack id for the module lifetime
- where: packages/ui/src/components/ToolPalette/stacks.ts:48 (warnStacks)
- scenario: A development host repeatedly opens documents with generated tool ids in their stack configuration, with some ids absent from each document's registry → the global set grows for every miss and survives closing each document and unmounting every palette.
- evidence: read
- severity: low
- size: function
- cause: unbounded module-level warning cache
- confidence: sure

## Grid arrows use the wrong columns when a rail contains a slot
- where: packages/ui/src/components/ToolRail/ToolRail.tsx:43 (ToolRail)
- scenario: Give a two-column rail four same-group items in this order: button A, a slot rendering one control, button B, button C. The drawn rows are A/slot and B/C. ArrowDown on A goes to C because the roving hook packs only the three marked buttons into rows. It should go to B, directly below A, while the slot keeps its own tab stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/useRovingTabIndex.ts
- size: design
- cause: grid navigation discards cells occupied by slots
- confidence: sure

## An open stack menu can still invoke a member after it becomes disabled
- where: packages/ui/src/components/ToolRail/RailStack.tsx:51 (RailStack)
- scenario: Open a three-tool stack menu, then switch modes through a global shortcut so the open menu's second tool becomes ineligible while two others stay eligible. The menu keeps the entries built at opening, and activating the second row still calls the previous onPress. It should reflect and enforce the current member list and disabled state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: the open menu holds a snapshot of member state and callbacks
- confidence: sure

## Removing the first ungrouped rail item remounts its surviving neighbors
- where: packages/ui/src/components/ToolRail/items.ts:73 (railRuns)
- scenario: Render an ungrouped slot followed by two ungrouped buttons, focus one of those buttons, then remove the slot in response to an external state change → the run's React key changes from the slot id to the first button id. The surviving button loses focus, and surviving slots or stack buttons can lose local state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolRail/ToolRail.tsx
- size: design
- cause: the run's React identity depends on its first item
- confidence: sure

## The keyboard-navigation story misidentifies the button in the tab order
- where: packages/ui/src/components/ToolPalette/ToolPalette.stories.tsx:75 (KeyboardNav)
- scenario: Open KeyboardNav with Select active and press ArrowDown from Select → Lasso gains focus and tabIndex 0 while Select keeps its active state and gets tabIndex -1. The story says only the active tool participates in the tab order, but that applies to entry from outside the palette.
- evidence: read
- severity: low
- size: line
- cause: story description confuses the entry stop with the focused stop
- confidence: sure

## Focusable skips validation when its child changes
- where: packages/ui/src/components/Tooltip/Focusable.tsx:66 (Focusable)
- scenario: Keep Focusable mounted and have its child switch from a native button to a custom component that renders a span and drops the ref and DOM props → the tooltip loses its trigger and the development check stays silent. Neither dependency changes, so the effect never checks the replacement.
- evidence: read
- severity: low
- size: line
- cause: validation dependencies omit changes to the child
- confidence: sure

## A long unbroken label can overflow its tooltip
- where: packages/ui/src/components/Tooltip/Tooltip.module.css:12 (tooltip)
- scenario: Pass a long generated filename consisting of letters with a short extension as the tooltip text → the bubble is capped at 260px, but the filename can paint outside its border and beyond the viewport even when the bubble is positioned within it. The text should wrap within the bubble.
- evidence: read
- severity: low
- size: line
- cause: capped tooltip width without a rule for unbroken text
- confidence: sure

## Native dragging can cancel an enabled in-app carry
- where: packages/ui/src/components/ToolPalette/ToolPalette.tsx:143 (ToolPaletteRail)
- scenario: Configure onToolDragStart and carryTool together and return a payload for a tool. A desktop mouse drag on that tool starts the pointer carry but the button is also natively draggable. When the browser starts the HTML drag it can issue pointercancel, which cancels the carry before it can drop on the canvas. The palette needs a way to apply the selected drag behavior to that tool.
- evidence: read
- severity: medium
- size: function
- cause: one press arms competing native and in-app drag paths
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
<!-- done: 14 findings, files read: 21 -->
