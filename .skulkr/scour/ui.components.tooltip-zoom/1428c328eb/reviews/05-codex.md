## Two open tooltip triggers can swallow an unrelated document-level Escape stop
- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:41 (useEscapePassesThrough)
- scenario: Mount two ordinary controlled-open TooltipTriggers together and press Escape in an editor while a document capture listener registered between the tooltip hook's before and after listeners calls stopPropagation. Both layout effects wrap the same event before the passive effects run, so the second wrapper records the stops and saves the first wrapper as its original. The first after listener restores the native method, then the second restores the first wrapper and replays the surviving stop into a counter whose after listener already ran. The editor receives a key the other listener stopped, and the event leaves capture with an obsolete wrapper installed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/escapePassesThrough.test.tsx
- size: design
- cause: independently nested wrappers restored in registration order
- confidence: sure

## Held buttons discard the caller's accessible description
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:53 (stillReachable)
- scenario: A kit Button has aria-description="Exports the current page" and becomes disabled with a reason already announced by its surrounding property row. Button passes the native description through, then useUntoldReason returns undefined and stillReachable explicitly overwrites aria-description with it. The button loses its independent description even though only the repeated hold reason should be suppressed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/buttonTooltip.test.tsx
- size: line
- cause: unconditional overwrite of cloned description
- confidence: sure

## A held option can block the next selectable value on a physical arrow key
- where: packages/ui/src/components/heldItem.ts:109 (useHeldPick)
- scenario: Focus a closed Select with an enabled option selected, followed by a held option and another enabled option. A physical ArrowRight in LTR should skip the held option. The native capture listener queues a microtask to clear the key, and the browser can run it when that listener returns, before the later React-delegated keyboard listener invokes pick. When React Aria proposes the held option, pick treats it as a non-arrow selection and rejects it, leaving the original selection in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: microtask lifetime shorter than native event propagation
- confidence: sure

## CSS whitespace can hide an accent dependency and invalidate a tinted surface
- where: packages/ui/src/components/accentFamily.ts:28 (readsAccent)
- scenario: Give ThemeProvider tints={['var( --wzl-accent )']} and render a tinted Button with tint={0}. The theme supplies the CSS string verbatim. The spaces are valid in var(), but readsAccent misses the dependency, so the button omits data-tint-accent and derives its local accent from a tint that reads that same accent. Both properties become invalid instead of using the inherited accent.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/appearance.test.tsx
- size: function
- cause: literal substring matching of CSS functions
- confidence: sure

## The ink cutoff picks black below 4.5:1 on saturated blue
- where: packages/ui/src/components/inkOn.module.css:6 (.inkOn)
- scenario: Give a labeled SpanStrip span color="#0068ff" and let the playhead fill it. The opaque ground has OKLCH lightness about 0.567, so the rule draws black. Its WCAG relative luminance is about 0.171, giving black about 4.42:1 and white about 4.75:1. The rule picks the lower-contrast ink even though white meets the stated threshold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/inkOn.browser.test.tsx
- size: function
- cause: OKLCH lightness used as WCAG relative luminance
- confidence: sure

## Canceling a zoom drag can replace the zoom that existed before the edit
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:71 (ZoomControl)
- scenario: The app owns zoom 4, then narrows max to 2. ZoomControl displays 200% as documented. Start dragging the slider below 200% with onZoomInput writing back to the app, then press Escape. Slider restores the starting thumb at log2(2), which ZoomControl sends to the app as 2 before onZoomCancel. The app's zoom was 4 before the edit and should be restored to 4.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ZoomControl/ZoomControl.test.tsx
- size: function
- cause: displayed clamp also used as the cancellation baseline
- confidence: sure

## The percentage field omits ZoomControl's edit cancellation callback
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:80 (ZoomControl)
- scenario: A caller observes onZoomCancel. Edit the zoom percentage and abandon the entry with Escape, or leave unreadable text and blur. The field has only an onChange adapter and onZoomCancel is wired exclusively to the slider, so the typed edit cannot report cancellation as required by the edit protocol for typed fields.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ZoomControl/ZoomControl.test.tsx
- size: function
- cause: typed path adapts only the commit callback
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

<!-- done: 7 findings, files read: 17 -->
