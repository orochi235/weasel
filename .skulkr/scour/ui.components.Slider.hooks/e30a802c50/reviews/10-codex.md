## Region drags pass a shortened thumb list to bounds callbacks
- where: packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)
- scenario: Give the first of two thumbs a bounds callback returning `[0, thumbs[1].value]`. Rendering and dragging the individual thumb supply both thumbs. Pressing the region between them calls the same callback with the second thumb removed and throws reading `value`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds evaluated against a filtered list
- confidence: sure

## Strict region drags reject valid one-stop moves on unevenly spaced stops
- where: packages/ui/src/components/Slider/useRegionDrag.ts:72 (useRegionDrag)
- scenario: On a linear 0–100 track with strict stops at 0, 50, 90 and 100, start with thumbs at 0 and 90 and drag their region one stop right. Both can land on the next stop at 50 and 100, but the shared 10-point shift limit rejects the first thumb's 50-point move and neither moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: continuous shared displacement limits applied to discrete stop moves
- confidence: sure

## A completed region drag can also activate the content it dragged
- where: packages/ui/src/components/Slider/useRegionDrag.ts:86 (useRegionDrag)
- scenario: Render a button wide enough to fill an interior region, drag from it past the threshold, then release over that same button. The session commits the region move and leaves the ensuing click intact, so the button also activates. The region should preserve the button click for presses that stay below the threshold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderRegion.tsx
- size: function
- cause: click remains enabled after drag recognition
- confidence: likely

## Pointer snapping can settle a strict slider between stops
- where: packages/ui/src/components/Slider/useThumbDrags.ts:76 (beginThumbDrag)
- scenario: With strict stops at 0, 50 and 100 and a thumb bounded to [0, 80], drag near 100. The map chooses 100 and the subsequent bounds clamp publishes 80. A move-nearest track press makes the same mistake. The nearest reachable stop is 50.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts, packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: clamping after detent selection
- confidence: sure

## Drag-off removal uses the previous move's position at release
- where: packages/ui/src/components/Slider/useThumbDrags.ts:91 (beginThumbDrag)
- scenario: Move a removable thumb beyond the drop-off threshold, then release at a point back on the track without an intervening move event. The release removes the thumb because the previous move set the flag. The same release on the track after a normal in-bounds move keeps it. Releasing back on the track should keep the thumb in either case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release coordinates ignored by removal check
- confidence: sure

## Installing a removal callback mid-drag cannot enable drag-off removal
- where: packages/ui/src/components/Slider/useThumbDrags.ts:77 (beginThumbDrag)
- scenario: A caller supplies no removal callback at press, then enables removal on the next render while the same thumb is held. Move off the track and release. The latest handler exists at release, but the move listener still sees the initial absent callback and never marks the thumb for removal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: removal eligibility reads the press-time props
- confidence: sure

## Keyboard edits can be overwritten by an active pointer drag
- where: packages/ui/src/components/Slider/useSliderPointer.ts:37 (onThumbPointerDown)
- scenario: Start dragging a focused thumb to 60, then press ArrowRight while holding the mouse still. The key handler can commit 61 while the pointer still owns its 60 buffer. Releasing the pointer commits 60 over 61, or Escape restores the value from before the keyboard edit. The interactions need a single owner or a shared edit so a completed key edit is not rolled back by the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/useThumbDrags.ts
- size: function
- cause: ownership gate covers pointer presses only
- confidence: sure

## Detents can throw when the choice list shrinks during a drag
- where: packages/ui/src/components/Slider/useDetents.ts:115 (useDetents)
- scenario: Begin a drag with five choices, then rerender with two choices while the pointer remains held. The active drag still snaps against the five old indices. A move to index 4 calls the newest detent handler, which reads `items[4].value` from the two-choice list and throws. Releasing after a preview of the old index can also throw at line 121. Replacing choices in place can silently commit a different choice for the same old index.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: design
- cause: gesture indices and callbacks use different choice lists
- confidence: sure

## A commit-only detent slider speaks the old choice while previewing a new one
- where: packages/ui/src/components/Slider/useDetents.ts:110 (useDetents)
- scenario: Spread detents `['low', 'medium', 'high']` onto a slider with value `'low'` and only an onChange callback. Drag to high and hold. The Slider draft moves the thumb to index 2 but copies the press-time valueText, so the rendered thumb still has aria-valuetext="low". The preview should publish the spoken label for index 2.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderThumb.tsx, packages/ui/src/components/Slider/types.ts
- size: design
- cause: spoken label is stored on the thumb independently of its draft value
- confidence: sure

## Setting a Slider to read-only leaves its active gesture live
- where: packages/ui/src/components/Slider/useSliderHold.ts:52 (useSliderHold)
- scenario: A shared control becomes read-only after the user begins dragging a thumb or region. Further pointer moves still preview edits and release still commits them because the hold only changes the React handlers, while the active session listens on the document.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/useRegionDrag.ts
- size: function
- cause: access changes do not cancel active pointer sessions
- confidence: sure

## Shift-dragging every thumb can leave the thumbs off the step grid
- where: packages/ui/src/components/Slider/useThumbDrags.ts:114 (beginShiftAllDrag)
- scenario: On a linear 0–100 slider with step 10, use a magnetic stop at 25 to place one thumb there, then shift-drag thumbs at 25 and 60 ten units right, clear of the stop. The linear path snaps the delta to 10 and emits 35 and 70. The same drag with an explicitly supplied linear scale snaps the resulting values to the grid. The documented grid applies to each thumb even without an explicit scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: linear shift path quantizes only the shared delta
- confidence: sure

## Magnetic stop distance is measured from the rounded value instead of the pointer
- where: packages/ui/src/components/Slider/useSpan.ts:53 (useScale)
- scenario: On a 1,000px track from 0 to 100 with step 10 and an 8px snap radius, drag exactly onto the stop at 24. The pointer value rounds to 20 first, and the stop is then rejected as 40px away. The pointer is sitting on the stop and should land there.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/slider.ts
- size: function
- cause: magnetic attraction runs after step quantization
- confidence: sure

## A track press that chooses the existing value sends a preview with no terminal callback
- where: packages/ui/src/components/Slider/useSliderPointer.ts:96 (onTrackPointerDown)
- scenario: On a single-thumb stepped slider at 50, press bare track just outside the thumb's hit area where the value still rounds to 50, then release without moving. onInput fires with 50, but release skips onChange because the value is unchanged. A caller that opens a transaction or overlay on preview never gets a terminal callback. A press that selects the current value can start tracking without previewing it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: function
- cause: unchanged track-press seed is always previewed
- confidence: sure

## A bare-track press on a nested Slider starts edits on both sliders
- where: packages/ui/src/components/Slider/useSliderPointer.ts:99 (onTrackPointerDown)
- scenario: Render another Slider inside a region of an outer Slider with regionDrag off and trackClick="move-nearest". Press the inner slider's bare track. The inner handler starts a drag and lets pointerdown bubble. The outer handler sees neither a thumb target nor an enabled region drag, so it starts its own drag on the same pointer and commits on the same release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handled track presses bubble to an enclosing track
- confidence: sure

## Files read

packages/ui/src/components/Slider/useBoxes.ts
packages/ui/src/components/Slider/useDetents.ts
packages/ui/src/components/Slider/useLatestHandlers.ts
packages/ui/src/components/Slider/useRegionDrag.ts
packages/ui/src/components/Slider/useSliderGeometry.ts
packages/ui/src/components/Slider/useSliderHold.ts
packages/ui/src/components/Slider/useSliderPointer.ts
packages/ui/src/components/Slider/useSpan.ts
packages/ui/src/components/Slider/useThumbDrags.ts

<!-- done: 14 findings, files read: 9 -->
