## Canceling a detent drag replays intervening values as new previews
- where: packages/ui/src/components/Slider/useDetents.ts:138 (useDetents)
- scenario: With items [10, 20, 30, 40], a controlled slider starts at 10, drags to 40, and is canceled with Escape. The underlying slider's putback of index 0 enters the same traversal loop as a pointer move. The caller hears 30, 20, and 10 before onCancel, although cancellation should put back 10 directly. This can trigger preview work for detents the pointer never revisited.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderEdits.ts, packages/ui-input/src/controlEdits.ts (if the putback is distinguished at its source)
- size: design
- cause: rollback and movement share the detent traversal path
- confidence: sure

## Restacking misses border-only size changes in custom readouts and labels
- where: packages/ui/src/components/Slider/useResizeWatch.ts:15 (useResizeWatch)
- scenario: A Slider renderReadout supplies a child whose hover CSS adds a thicker border, changing the size of its intrinsically sized readout wrapper without changing the slider's React props. A direct border-only change on the measured readout wrapper, for example via a selector targeting its data-readout attribute, leaves its observed content box unchanged. The stacking code reads the wrapper's offsetWidth and offsetHeight, but the watcher does not call it, so closely spaced readouts can overlap or extend past the reserved row height until another measurement.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: content-box observation for border-box measurements
- confidence: sure

## A key press calls the step callback during an open drag
- where: packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)
- scenario: Focus and drag a thumb on a Slider with a custom keyStep callback, then press ArrowRight before releasing the pointer. The handler calls keyStep and prevents the key's default before edits.step refuses the concurrent edit. The slider's context menu already checks edits.active before it invokes the removal callback. Keyboard input should likewise check before asking the caller to compute a step it cannot apply.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/thumbKeys.ts
- size: line
- cause: edit exclusivity checked after resolving keyboard input
- confidence: sure

## Files read

packages/ui/src/components/Slider/useBoxes.ts
packages/ui/src/components/Slider/useDetents.ts
packages/ui/src/components/Slider/useResizeWatch.ts
packages/ui/src/components/Slider/useSliderEdits.ts
packages/ui/src/components/Slider/useSliderGeometry.ts
packages/ui/src/components/Slider/useSliderHold.ts
packages/ui/src/components/Slider/useSliderInput.ts
packages/ui/src/components/Slider/useSpan.ts

<!-- done: 3 findings, files read: 8 -->
