## Region drags pass an incomplete thumb list to bounds callbacks
- where: packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)
- scenario: Give the right thumb of a two-thumb slider a bounds callback that applies a cap when its index is 1. A region drag calls it with index 0 and a one-thumb list, so the cap disappears and the region can move it past that cap. Bounds callbacks are documented to receive the full list and the thumb's index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partner filtering changes the bounds callback context
- confidence: sure

## Region dragging can collapse the span between thumbs
- where: packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)
- scenario: With a linear range of 0 to 100, step 10 and thumbs at 22 and 26, drag the inner region 7 value units right. The new values independently snap from 29 and 33 to 30 and 30. The region disappears instead of moving with its original width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent quantization of the two endpoints
- confidence: sure

## Strict pointer edits can commit a value between stops
- where: packages/ui/src/components/Slider/useSliderPointer.ts:93 (useSliderPointer)
- scenario: With range 0 to 100, strict stops at 0, 50 and 100 and a thumb at 50 bounded to [0, 75], press near 100 on the track and release. The track press chooses stop 100, clamps it to 75 and commits 75. A thumb drag follows the same sequence through draggedValue. The highest legal stop is 50.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/thumbDragValues.ts, packages/ui/src/components/Slider/useSpan.ts
- size: design
- cause: snapping occurs before bounds and ordering are applied
- confidence: sure

## Changing the detent list during a drag can throw on release
- where: packages/ui/src/components/Slider/useDetents.ts:121 (useDetents)
- scenario: Start at index 0 of three detents and drag to index 2. Before release, filter the choices down to two while keeping the Slider mounted. The active drag still commits index 2, but the latest callback reads items[2].value from the shorter list and throws. Reordering the same list can instead commit a different choice.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: design
- cause: gesture-start indices are decoded using the latest detent list
- confidence: sure

## Disabling a slider mid-drag lets the drag continue editing
- where: packages/ui/src/components/Slider/useSliderHold.ts:52 (useSliderHold)
- scenario: Start dragging an enabled thumb and change the Slider to disabled or read-only while the pointer is held, for example after a permission update. Further document-level moves still emit previews and release still commits even though the held control is supposed to refuse drags.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/useRegionDrag.ts
- size: design
- cause: hold only wraps new input handlers and never ends active sessions
- confidence: sure

## Step quantization changes the magnetic stop's pickup distance
- where: packages/ui/src/components/Slider/useSpan.ts:53 (useScale)
- scenario: On a 400 px linear track from 0 to 100, set step to 20, the magnetic stop to 25 and stopSnapPx to 8. A pointer at exactly 25 picks 20 because sliderAt measures attraction from the stepped value, which lies 20 px from the stop. The stop should attract a pointer directly over it.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/slider.ts
- size: function
- cause: attraction uses the quantized value instead of the pointer fraction
- confidence: sure

## Dragging a region can also activate the button inside it
- where: packages/ui/src/components/Slider/useRegionDrag.ts:86 (useRegionDrag)
- scenario: Render a wide button inside a draggable region, press it, move far enough to drag the region, and release over the same button. The region moves with the pointer, so the button can remain under it at release. Native click dispatch can still activate the button after the slider commits the drag, even though only a press below the drag threshold should act as a click.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderRegion.tsx
- size: function
- cause: crossing the drag threshold never suppresses the corresponding click
- confidence: likely

## Escape can undo a keyboard edit that already committed
- where: packages/ui/src/components/Slider/useSliderHold.ts:53 (useSliderHold)
- scenario: Drag a thumb from 50 to 60, press ArrowRight while holding the button, then press Escape. The drag focused the thumb and the arrow handler commits a key edit, but Escape sends the old drag-start array through onInput. A controlled caller that writes previews back loses the committed key value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/useRegionDrag.ts
- size: design
- cause: keyboard edits can commit while a pointer edit owns an older snapshot
- confidence: sure

## A track press can focus a different slider embedded in a region
- where: packages/ui/src/components/Slider/useSliderPointer.ts:98 (useSliderPointer)
- scenario: Render a second slider inside the leading region of a single-thumb slider, then press an uncovered spot on the outer track to move its thumb. The outer value moves, but the first descendant with role slider belongs to the inner slider, so the next arrow key edits the inner value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: function
- cause: descendant role query counts thumbs owned by other controls
- confidence: sure

## A thumb drop checks the last move's location instead of the release location
- where: packages/ui/src/components/Slider/useThumbDrags.ts:93 (useThumbDrags)
- scenario: Drag a removable thumb outside the drop zone, then move back onto the track and release before another pointermove is delivered. The pointerup has the in-track coordinates, but the stale droppedOff flag still removes the thumb. The inverse sequence misses an intended drop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: removal uses cached pointermove geometry
- confidence: sure

## A magnetic infinity stop can grab the thumb inside the finite range
- where: packages/ui/src/components/Slider/useSpan.ts:53 (useScale)
- scenario: Use a 100 px rail, a finite range of 0 to 100, endless="max", magnetic stops at 0 and 50, and no step. The internal infinity stop is 105. At the position for 99, the extension check does not run, but the infinity stop is about 5.7 px away and the default 8 px attraction snaps to it. The caller gets Infinity even though the pointer is still inside the finite range.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: function
- cause: synthetic infinity stops participate in finite-range attraction
- confidence: sure

## Layout measurements include transforms for sliders mounted in an iframe
- where: packages/ui/src/components/Slider/useBoxes.ts:39 (useBoxes)
- scenario: Portal a slider into a same-origin iframe and scale its 14 px thumb by two. The iframe element fails the parent realm's instanceof HTMLElement check, so untransformed measurement reports the 28 px client box. A curved slider then uses the wrong thumb width for its end inset.
- evidence: read
- severity: low
- fix:
- size: line
- cause: HTMLElement identity is tested against the enclosing JavaScript realm
- confidence: sure

## A drag that returns to its starting value leaves preview consumers without a completion event
- where: packages/ui/src/components/Slider/useThumbDrags.ts:23 (finish)
- scenario: A caller opens a temporary overlay on the first onInput and closes it on onChange or onCancel. Drag the thumb away from its initial value, return to the initial value, and release. The caller sees both previews but receives neither completion callback, so the overlay stays open. Region drags have the same lifecycle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useRegionDrag.ts
- size: design
- cause: a release with equal start and end values skips preview cleanup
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

<!-- done: 13 findings, files read: 9 -->
