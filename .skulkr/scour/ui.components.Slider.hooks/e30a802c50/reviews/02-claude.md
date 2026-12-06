## A track press beside two coincident thumbs always picks the lower one, which cannot move up
- where: packages/ui/src/components/Slider/useSliderPointer.ts:86 (onTrackPointerDown)
- scenario: `constraint: 'ordered'`, `trackClick: 'move-nearest'`, thumbs `[50, 50]` (a range that starts collapsed, or one a region drag pushed together), press the track at 80. The tie-break `gap(thumbs[i]) < gap(thumbs[index])` keeps index 0; `clampOrdered` bounds thumb 0 by thumb 1 (50 − gap), so thumb 0 moves *down* to 50 − gap instead of either thumb moving to 80, and the drag that follows stays on index 0, pinned below 50. Pressing below them works, pressing above never does. On a tie the press should take the thumb on the side the pointer is (the last tied thumb when the press is above their value, the first when below).
- evidence: read (clampOrdered in packages/ui-input/src/slider.ts:127)
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: line
- cause: tie broken by index, not by pointer side
- confidence: sure

## A region drag can push a thumb onto its neighbor, past the gap every other edit keeps
- where: packages/ui/src/components/Slider/useRegionDrag.ts:34 (regionReach)
- scenario: ordered thumbs `[10, 30, 60]`, step 1, drag the region between 30 and 60 left. Reach stops at `below - f[a]`, so thumb 1 lands exactly on 10, equal to thumb 0. A thumb drag or key step keeps them at least `step` (or (max−min)/1000) apart via `clampOrdered`. The result is a stacked pair that then triggers the track-press defect above and leaves `clampOrdered` on its fallback branch. The reach should keep the same gap from the outer neighbors as `clampOrdered` does.
- evidence: read
- severity: low
- size: line
- cause: neighbor bound without clampOrdered's gap
- confidence: sure

## Removing a thumb from its context menu during a drag lets the drag bring it back
- where: packages/ui/src/components/Slider/useSliderPointer.ts:46 (onThumbContextMenu)
- scenario: `onRemoveThumb` set. On a touch device a long press on a thumb opens the drag session and then fires `contextmenu` on the same thumb (or a mouse user right-clicks another thumb while dragging). The handler doesn't check `drags.held()`, so the consumer removes the thumb, but the running drag's buffer still holds the old list. The next move previews it again with `onInput(copy(buffer))` (and with stale indices), and the release commits it with `onChange`, so the thumb comes back. While a drag holds the slider the context-menu removal should be refused, as presses are.
- evidence: read
- severity: low
- size: line
- cause: context-menu path skips the held check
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
