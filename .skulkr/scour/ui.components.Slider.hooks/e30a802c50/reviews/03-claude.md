## Track press beside coincident thumbs picks the lower one, which the ordered constraint then pushes away from the press
- where: packages/ui/src/components/Slider/useSliderPointer.ts:83 (onTrackPointerDown)
- scenario: range slider, `constraint: 'ordered'`, `trackClick: 'move-nearest'`, thumbs `[50, 50]` (a user dragged them together, which the region drag allows, see below). Press the track at 80. Both gaps tie, the strict `<` keeps index 0, and `clampOrdered(80, next, 0, …)` caps thumb 0 at `50 - gap`, so thumb 0 steps *left*, away from the press, and the drag that follows holds a thumb that cannot pass 50. Should pick the thumb on the press's side (index 1 when the press is above, index 0 when below) when the gaps tie.
- evidence: read (clampOrdered in packages/ui-input/src/slider.ts:127)
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: nearest-thumb tie broken by index, not by press side
- confidence: sure

## A context-menu removal during a thumb drag is undone when the drag ends
- where: packages/ui/src/components/Slider/useSliderPointer.ts:46 (onThumbContextMenu)
- scenario: thumbs `[10, 50, 90]` with `onRemoveThumb`. Press and drag thumb 1 to 60, then right-click (desktop) or let a touch long-press fire `contextmenu` on it. The handler is not gated by `drags.held()`: it calls `onRemoveThumb(1)`, then `onInput`/`onChange` with `[10, 90]`. On pointerup the drag's `finish` compares its own buffer `[10, 60, 90]` with its start, sees a change, and calls `onChange([10, 60, 90])`, resurrecting the removed thumb. The removal is also computed from the render's `thumbs`, not the drag's preview. Should refuse the menu removal while a drag holds the slider, or end the drag first.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: context menu ignores the in-flight drag
- confidence: likely

## Region drag lets a thumb land on its neighbor, where thumb drags keep an ordered gap
- where: packages/ui/src/components/Slider/useRegionDrag.ts:34 (regionReach)
- scenario: `constraint: 'ordered'`, `step: 1`, thumbs `[20, 40, 60]`, drag region 2 (between 40 and 60) down hard. `below = f[0]`, so the reach lets thumb 1 reach exactly 20, coinciding with thumb 0. A thumb drag of thumb 1 stops at 21 (`clampOrdered` keeps `step`, or `(max-min)/1000`, apart). One rule answered two ways; the coincident pair then hits the tie bug above.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useRegionDrag.ts
- size: function
- cause: region reach ignores clampOrdered's gap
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

<!-- done: 3 findings, files read: 9 -->
