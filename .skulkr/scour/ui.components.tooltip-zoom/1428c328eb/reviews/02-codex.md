## Two open tooltip triggers leave Escape's stopPropagation replaced

- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:62 (useEscapePassesThrough)
- scenario: Mount two sibling controlled-open tooltips with the default keepEscape and focus a third control. Both document layout listeners run before either passive listener. The second saves the first wrapper as its original stopPropagation. The first passive listener restores the native method, then the second restores the first wrapper. The event reaches the focused control with a stale counting function, so its own stopPropagation no longer stops propagation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlapping per-trigger event patches
- confidence: sure

## Closed Select can lose the arrow direction before React handles a real key press

- where: packages/ui/src/components/heldItem.ts:109 (useHeldPick)
- scenario: In a closed Select with Red selected, Green disabled and Blue enabled, press Right Arrow on the trigger in a browser. The native target capture listener queues a microtask to clear the key. A browser-dispatched key event can run that microtask before React's delegated bubble listener handles the key. When React Aria picks Green, the held-item handler sees an empty key and rejects the change instead of advancing to Blue. Programmatic key dispatch from test JavaScript keeps the JavaScript stack active across both listeners and conceals this ordering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: microtask lifetime across native listeners
- confidence: likely

## The ink switch chooses white on opaque greens where black has better contrast

- where: packages/ui/src/components/inkOn.module.css:6 (.inkOn)
- scenario: In a SpanStrip, set the played span's color to #008c00 and leave ink unset. Its OKLab lightness is about 0.554, so the label uses white. Its relative luminance is about 0.188, giving white about 4.42:1 and black about 4.75:1. The threshold follows neutral colors and chooses the lower-contrast ink for this opaque fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: OKLab lightness substituted for relative luminance
- confidence: sure

## A button disabled with a reason still runs its drop handlers

- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (DROPPED_PRESSES)
- scenario: Use a Button as a file drop target with onDragOver calling preventDefault and onDrop importing the files. Disable it with a reason so it remains reachable for its tooltip. Drop a file on it. Both native drag handlers are still attached, so the disabled control imports the file even though the held wrapper promises to drop its drag handlers.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag event filter only includes dragstart
- confidence: sure

## Files read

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

<!-- done: 4 findings, files read: 17 -->
