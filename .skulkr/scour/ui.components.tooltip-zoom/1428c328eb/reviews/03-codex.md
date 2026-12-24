## Concurrent open tooltips can discard another listener's Escape stop
- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:40 (useEscapePassesThrough)
- scenario: Mount two open controlled tooltip triggers together with focus in an unrelated editor. Both layout listeners wrap the event before either passive listener runs. If another document capture listener between those groups stops Escape, the second wrapper counts that stop and both React Aria stops. The first tooltip decrements its own empty counter. Restoring and replaying from the second wrapper calls the first wrapper after its replay has already run, so the unrelated stop is lost and Escape reaches the editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: independent wrappers patch the same event
- confidence: sure

## Typed zoom cancellation never reaches onZoomCancel
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:79 (ZoomControl)
- scenario: Edit the percentage with the keyboard and press Escape or commit unreadable text. The edit protocol explicitly covers these typed cancellations and ZoomControl identifies typed zoom as an edit, but onZoomCancel is wired only to the slider. A caller tracking cancellation receives nothing from the percentage field.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: cancel callback wired only to the drag path
- confidence: sure

## A real arrow key can fail to step past a held select option
- where: packages/ui/src/components/heldItem.ts:108 (useHeldPick)
- scenario: In a closed Select with Red selected, Green disabled and Blue enabled, press Right with a physical keyboard. The native listener on the button notes the key and queues a microtask. During browser-dispatched events, the microtask checkpoint can clear it before React's delegated keyboard listener handles the change farther up the DOM. When React Aria proposes Green, pick treats it as a non-step and drops it instead of advancing to Blue. The synchronous fireEvent key tests keep JavaScript on the stack across propagation and do not exercise that ordering.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: key cleared before delegated keyboard handling
- confidence: likely

## Saturated purple spans get the lower-contrast ink
- where: packages/ui/src/components/inkOn.module.css:6 (.inkOn)
- scenario: Give a SpanStrip span the supported color string #b000ff. Its OKLCH lightness is about 0.57, so the rule chooses black. Its relative luminance is about 0.165, giving black about 4.3:1 and white about 4.9:1. The documented contrast choice should yield white.
- evidence: read
- severity: low
- fix:
- size: design
- cause: OKLCH lightness used in place of relative luminance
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
