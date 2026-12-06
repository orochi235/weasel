## A thumb's context menu removes it during a live drag, and the drag's release then commits the stale buffer
- where: packages/ui/src/components/Slider/useSliderPointer.ts:46 (onThumbContextMenu)
- scenario: touch slider with `onRemoveThumb`; a long press on a thumb opens a pointer session (beginThumbDrag) and, with the finger still down, Android/Chrome fires `contextmenu` on the thumb. The handler does not check `drags.held()`, so it removes the thumb and emits onInput/onChange with N−1 thumbs. On lift, the drag's `onEnd` runs `finish(buffer, start, …)` with the N-thumb buffer captured at press: if the finger moved at all, it calls onChange with the removed thumb back in (and `index` may now name a different thumb); same with a mouse right-click while the left button is dragging. Should ignore the context menu while a drag holds the slider (or cancel the drag first).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: missing held() guard on context menu
- confidence: likely

## A track click above two coincident thumbs of an ordered slider picks the lower one, which cannot move up
- where: packages/ui/src/components/Slider/useSliderPointer.ts:78 (onTrackPointerDown, nearest-thumb loop)
- scenario: `constraint: 'ordered'`, thumbs `[{value: 0}, {value: 0}]` (a range starting collapsed), click at 70%. The gaps tie, the strict `<` keeps index 0, and `clampOrdered(…, index 0)` caps it at thumb 1's value (fallback branch lo=hi=0), so nothing moves and the drag that follows is pinned too. With thumbs `[5,5]` and step 1 it is worse: upper = 5−1, so a click above moves thumb 0 *down* to 4. On a tie the thumb on the click's side (the last one when the click is above, the first when below) should be picked.
- evidence: read (traced through clampOrdered in packages/ui-input/src/slider.ts:127)
- severity: medium
- size: line
- cause: tie-break ignores click side
- confidence: sure

## A region drag lets the moved thumbs land on their ordered neighbors, where a thumb drag keeps a step apart
- where: packages/ui/src/components/Slider/useRegionDrag.ts:27 (regionReach)
- scenario: `constraint: 'ordered'`, `step: 1`, thumbs [10, 20, 30, 40], drag region 2 (thumbs 1–2) left as far as it goes. `below = f[index-2]` lets thumb 1 reach 10, the same value as thumb 0, whereas a thumb drag (`draggedValue` → `clampOrdered`) stops it at 11. The two drags answer "how close may ordered thumbs get" differently; `RegionDragArgs.props` does not even carry `constraint`/`step`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useRegionDrag.ts, packages/ui/src/components/Slider/SliderRegion.tsx
- size: function
- cause: reach ignores ordered gap
- confidence: likely

## A drag already running when the slider becomes disabled or read-only still commits
- where: packages/ui/src/components/Slider/useSliderHold.ts:52 (pointer), packages/ui/src/components/Slider/useThumbDrags.ts:107
- scenario: a consumer sets `disabled` (or an enclosing Disabled scope engages) while a thumb or region is being dragged. `hold.pointer` only swaps the press handlers, and region drags are only turned off for new presses; the open pointer session keeps sending onInput and commits onChange on release to a control that now refuses edits. Becoming held should cancel the session (put the start back, onCancel).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/useRegionDrag.ts, packages/ui/src/components/Slider/SliderBody.tsx
- size: function
- cause: hold not observed by live sessions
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

<!-- done: 4 findings, files read: 9 -->
