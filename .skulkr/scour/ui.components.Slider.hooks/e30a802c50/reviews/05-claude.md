## A track press beyond two coincident ordered thumbs moves the wrong one, away from the press
- where: packages/ui/src/components/Slider/useSliderPointer.ts:83 (onTrackPointerDown)
- scenario: `constraint: 'ordered'`, `trackClick: 'move-nearest'`, thumbs `[50, 50]` (a range collapsed to a point, an everyday state), press the track at 80. Both gaps tie, the strict `<` keeps index 0, and `clampOrdered` holds thumb 0 below thumb 1 minus the gap, so thumb 0 jumps to `50 - gap` (away from the press) and the drag that follows can never pass 50. It should pick the thumb on the press's side of the stack (index 1 for a press above, index 0 below).
- evidence: read (clampOrdered in packages/ui-input/src/slider.ts:127)
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: function
- cause: nearest-thumb tie broken by index, not by side of press
- confidence: sure

## The thumb context menu removes a thumb while a drag is running, and the drag then indexes a list that changed
- where: packages/ui/src/components/Slider/useSliderPointer.ts:46 (onThumbContextMenu)
- scenario: with `onRemoveThumb`, a touch long-press on a thumb (Android fires `contextmenu` on long-press) or a right-click during a left-button drag: the pointerdown opened a thumb drag session; contextmenu calls `onRemoveThumb`, then `onInput`/`onChange` with the thumb gone. The session is still open with `index` and a buffer from the old list, so a following move previews (and the release commits) the old full thumb list, bringing the removed thumb back. Unlike the pointer handlers, it never checks `drags.held()`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: missing held() guard on context menu
- confidence: likely

## A region drag lets a thumb meet its outer neighbor, where a thumb drag keeps a gap between ordered thumbs
- where: packages/ui/src/components/Slider/useRegionDrag.ts:34 (regionReach)
- scenario: `constraint: 'ordered'`, `step: 1`, thumbs `[20, 40, 60]`; drag region 2 (between 40 and 60) down. Its reach runs to `below - f[a]` = thumb 0's fraction exactly, so thumb 1 lands on 20, coinciding with thumb 0. Dragging thumb 1 itself goes through `clampOrdered`, which stops it at 21 (`below + step`). The same question, how close ordered thumbs may sit, is answered two ways, and the region drag produces a state the thumb drag would refuse.
- evidence: read (clampOrdered in packages/ui-input/src/slider.ts:135)
- severity: low
- fix: packages/ui/src/components/Slider/useRegionDrag.ts
- size: function
- cause: region reach ignores clampOrdered's minimum gap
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
