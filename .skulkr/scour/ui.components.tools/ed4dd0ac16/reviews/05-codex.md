## A press below drag slop can drop a tool and activate it
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)
- scenario: Press a tool button near the edge of an adjoining canvas and release over the canvas within the configured drag slop. The canvas receives a drop, and the captured button can still receive its activation click. A gesture within slop should only activate the tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/carry/carry.ts
- size: design
- cause: slop gates feedback and click suppression, while routing starts immediately
- confidence: sure

## Carry click suppression uses the wrong window for a palette rendered into another document
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:45 (useToolCarry)
- scenario: Portal a palette into a same-origin iframe from the parent app, then drag a tool from its button onto a canvas in that iframe. Carry routing uses the button's owner document, but suppression listens in the parent window. The iframe's captured release click can activate the source button or open its stack menu after the drop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: global window used for release-click suppression
- confidence: sure

## A stack forgets its last tool when visibility moves it into another group
- where: packages/ui/src/components/ToolPalette/ToolPalette.tsx:147 (ToolPaletteRail)
- scenario: Put Rect in Shapes and Pen and Pencil in Draw, and stack them in that order. Choose Pencil, switch to Select, then exclude Rect. The two remaining members move the stack from Shapes to Draw. React remounts it under the new group, so its face becomes Pen instead of the last-used Pencil.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolRail/ToolRail.tsx, packages/ui/src/components/ToolRail/RailStack.tsx
- size: design
- cause: stack history lives below the group keyed by the first visible member
- confidence: sure

## A stack forgets its last tool after temporarily shrinking to one member
- where: packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)
- scenario: Use Star from a Shapes stack, select Pen, then temporarily filter the stack down to Rect. Restoring all Shapes brings back the stack with Rect as its face. Star should remain the last-used face when the stack returns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolPalette/ToolPalette.tsx, packages/ui/src/components/ToolRail/RailStack.tsx
- size: design
- cause: switching to a plain button unmounts the stack and discards its history
- confidence: sure

## Grid navigation counts different cells from the rendered rail
- where: packages/ui/src/components/ToolRail/ToolRail.tsx:43 (ToolRail)
- scenario: In one two-column run, render A, a readout slot, B, and C. B is visually below A. The roving selector excludes the slot and computes rows [A, B] and [C]. ArrowDown from A therefore focuses C in the other column instead of B.
- evidence: read
- severity: medium
- fix: packages/ui/src/useRovingTabIndex.ts
- size: design
- cause: non-roving slots occupy grid cells but are omitted from row calculation
- confidence: sure

## An open stack menu can press a member disabled or removed since opening
- where: packages/ui/src/components/ToolRail/RailStack.tsx:37 (RailStack)
- scenario: Open a stack for Rect, Ellipse, and Star. While the menu stays open, rerender the stack with Ellipse disabled or filtered out and keep the other two members. Ellipse still appears enabled in the menu and activates its old callback. The open menu should reflect the current items or close when they change. Setting the whole rail disabled also leaves the already-open menu actionable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: open menu stores a snapshot of entries and callbacks
- confidence: sure

## Concurrent touches reuse and clear each other's carry ghosts
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:39 (useToolCarry)
- scenario: With two fingers on different carry-enabled tools, move the first past slop and then the second. Both pointer sessions run, but the second moves the first tool's ghost to the second finger. Releasing either finger clears the only ghost while the other carry is still in progress.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-pointer sessions share a single unowned ghost state
- confidence: sure

## The stack menu closes on a secondary pointer press on its trigger
- where: packages/ui/src/components/ToolRail/RailStack.tsx:72 (RailStack)
- scenario: Open the stack menu and right-click its trigger. The raw pointer-down is passed to the menu's close handler, so the open stack closes even though there is no primary activation click. Only the trigger's primary press should toggle the menu.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unfiltered pointer-down toggles the menu
- confidence: likely

## Switching to a tool with no options remounts persistent bar controls
- where: packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:52 (ToolOptionsBar)
- scenario: Render a keyed loupe control as a child beside the active tool's schema, then switch by shortcut to a tool without options. The same control loses focus and local state because the root switches from PrefsBar to Bar and React unmounts the subtree. A control shared across tools should survive the switch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: function
- cause: schema presence changes the type of the parent around persistent children
- confidence: sure

## An empty fragment leaves a blank options band
- where: packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:50 (ToolOptionsBar)
- scenario: Render an options bar with no schema and children such as `<>{showLoupe && <LoupeControls />}</>`, with showLoupe false. Children.toArray counts the fragment, while Bar opens it and finds no cells. The empty, fixed-height toolbar consumes the space the options row promises to release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: emptiness check counts fragments that the bar flattens
- confidence: sure

## Canceling a moved carry with Escape can still activate its source
- where: packages/ui/src/components/ToolPalette/useToolCarry.tsx:47 (useToolCarry)
- scenario: Press a carry-enabled tool, move past slop, return to the original button while still pressed, then hit Escape and release over the button. Escape cancels the pointer session and clears the ghost. Because suppression is armed only on the successful pointer-up path, the same press can click the tool or open its stack menu anyway.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/pointerSession/pointerSession.ts
- size: function
- cause: cancellation drops release-click suppression
- confidence: likely

## Development warnings retain every missing stack ID for the life of the module
- where: packages/ui/src/components/ToolPalette/stacks.ts:48 (warnStacks)
- scenario: In a long-lived editor development session, open documents that persist different tool stacks with generated plugin-tool IDs that are no longer registered. Each distinct missing ID remains in memory after the palette and document close. The warning deduplication has no bound or lifecycle cleanup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning set
- confidence: sure

## Native meters raise an interactive-role warning as tooltip triggers
- where: packages/ui/src/components/Tooltip/Focusable.tsx:46 (triggerProblem)
- scenario: Wrap a native `<meter value={0.5} />` in Focusable to give it a keyboard-reachable tooltip describing the gauge. It has the implicit meter role, which Focusable accepts when declared explicitly, but the development check warns that it lacks an interactive role.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checking the role attribute without recognizing native meter and progress semantics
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
<!-- done: 13 findings, files read: 21 -->
