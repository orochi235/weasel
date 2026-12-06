## A track press beside two coincident thumbs moves the wrong one, backwards, under `ordered`
- where: packages/ui/src/components/Slider/useSliderPointer.ts:84 (onTrackPointerDown)
- scenario: `constraint: 'ordered'`, `step: 1`, thumbs `[50, 50]` (stacked, e.g. both initialized there or pushed together by a region drag), click the track at 80. The nearest-thumb loop keeps the lowest index on a tie (`<`), so thumb 0 is picked; `clampOrdered(80, next, 0, …, 1)` caps it at `above - gap` = 49, so the press moves thumb 0 *left* to 49 and the drag that follows cannot pass 49. Should pick the coincident thumb on the press's side (the highest index when pressing above, the lowest when below), so thumb 1 moves to 80.
- evidence: read (clampOrdered in packages/ui-input/src/slider.ts:127)
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: tie broken by index, not by press side
- confidence: sure

## A region drag can land a thumb exactly on its outer neighbor, closer than any thumb drag allows
- where: packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)
- scenario: ordered slider with thumbs `[10, 30, 60]`, `step: 1`; drag region 2 (between 30 and 60) left. `below` is `f[0]` itself, so the reach lets thumb 1 land on 10, coincident with thumb 0. A thumb drag of the same thumb stops at 11 (`clampOrdered` keeps one `step`, or `(max-min)/1000`, of gap). The two drags answer "how close may ordered neighbors get" differently, and the coincident pair then triggers the stacked-thumb track-press bug above.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useRegionDrag.ts
- size: function
- cause: reach bounded by neighbor value, not neighbor ± ordered gap
- confidence: sure

## The thumb context menu removes a thumb while a drag of it is still running
- where: packages/ui/src/components/Slider/useSliderPointer.ts:46 (onThumbContextMenu)
- scenario: touch, `onRemoveThumb` set: a long-press on a thumb starts a primary thumb drag (pointerdown), then the browser fires `contextmenu`; the handler does not check `drags.held()`, so it removes the thumb and fires onInput/onChange with the shorter list. The drag session is still open with the pre-removal buffer: a small move then pointercancel/pointerup makes `finish` send `onInput(start)` (thumb restored) + onCancel, or commit the buffer with the removed thumb back in. Should ignore the context menu (or end the drag) while a drag holds the slider.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: context menu not gated on held drag
- confidence: likely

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

<!-- done: 3 findings, files read: 9 -->
