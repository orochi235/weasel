## Move-nearest picks the farther thumb across a ring seam
- where: packages/ui/src/components/Slider/sliderDrags.ts:77 (trackRun)
- scenario: On a full-ring slider with overhang and move-nearest, put thumbs at fractions 0.96 and 0.30 and press bare track at 0.04. The first thumb is 0.08 turns away across the seam, but the code compares 0.92 against 0.26 and moves the second thumb.
- evidence: read
- severity: medium
- size: line
- cause: linear distance on a closed span
- confidence: sure

## A free region cannot move when an outer thumb is already crossed
- where: packages/ui/src/components/Slider/regionPlace.ts:12 (regionLimits)
- scenario: Render regions on a free 0–100 slider with values [70, 20, 40, 60]. The region from 20 to 40 has a visible positive width. Dragging it a little right would move that pair to [25, 45], but the first thumb must reach 70 and the second must stay at or below 60. No landing can satisfy both limits even though the slider permits crossing.
- evidence: read
- severity: medium
- size: function
- cause: list-neighbor limits applied to free thumbs
- confidence: sure

## An illegal magnetic landing suppresses the unsnapped region position
- where: packages/ui/src/components/Slider/regionPlace.ts:188 (shiftedPair)
- scenario: On a 100 px linear span from 0 to 100, drag the pair [20, 40] by 9 px with no step, a stop at 35 and a fixed upper bound of 30 on the first thumb. The stop pulls the first thumb toward 35, which is illegal. The fallback tries fixed edges and chooses [30, 50], skipping the legal unsnapped request [29, 49].
- evidence: read
- severity: medium
- size: function
- cause: fallback omits the unsnapped request
- confidence: sure

## Shift-all skips a legal step when the pointer is exactly at a rounding boundary
- where: packages/ui/src/components/Slider/thumbDragValues.ts:169 (roundingPoints)
- scenario: On a linear 0–64 slider with step 8, shift [8, 24] by 12 value units with an upper bound of 16 on the first thumb. At 12, the values round up to [24, 40], which is illegal. Immediately short of 12, [16, 32] is legal. The walk excludes the breakpoint equal to the request, so its next candidate is just below the breakpoint at 4 and the thumbs return to [8, 24].
- evidence: read
- severity: medium
- size: line
- cause: rounding point at the request excluded
- confidence: sure

## A finite bound inside the endless gap lets a single-thumb drag emit infinity
- where: packages/ui/src/components/Slider/thumbDragValues.ts:36 (draggedValue)
- scenario: Set min 0, max 100, step 10, endless max, and give the thumb bounds [0, 108] so it can choose any finite value on the track. Drag to the infinity stop at 110. Clamping produces 108, which the outer slider maps to Infinity because it is beyond the midpoint at 105. The last legal consumer value is 100.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: clamping after detent selection can land in the endless gap
- confidence: sure

## A low-sample gradient cannot follow a full ring
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:84 (spannedBand)
- scenario: Set samples to 1 for a simple red-to-blue ramp with no breaks on a full-ring slider using overhang. There is one segment and its SVG gradient runs along the chord from fraction 0 to fraction 1. Those fractions occupy the same point, so the chord is degenerate and cannot put the middle color halfway around the ring or distinguish the two sides of the seam.
- evidence: read
- severity: medium
- size: function
- cause: sampling does not split a closed or long arc before creating chord gradients
- confidence: sure

## Thumb pile sorting treats the middle of a ring as a seam
- where: packages/ui/src/components/Slider/thumbPile.ts:37 (thumbInPile)
- scenario: On a free ring with a 300 px circumference, give the thumbs fractions [0.4995, 0.5005]. They make a subpixel pile away from the seam. Press the first half of its hit area in reading order. The picker chooses the second list member because the midpoint-based sort puts every fraction over 0.5 first. This pile should be shared in list order.
- evidence: read
- severity: low
- size: line
- cause: seam sorting triggered by straddling the midpoint
- confidence: sure

## Group drags can cross a thumb inserted while the drag is open
- where: packages/ui/src/components/Slider/regionDrag.ts:23 (regionRun), packages/ui/src/components/Slider/thumbDrags.ts:109 (shiftAllRun)
- scenario: Start an ordered region drag between identified thumbs at 20 and 40, with another thumb at 90. The parent inserts a new identified thumb at 45 mid-drag. Move the held pair by 15. The edit still locates both held thumbs in the live list and writes [35, 55, 45, 90], because the upper neighbor used for validation remains 90. Shift-all likewise tests only the original members and can write them across a newly inserted thumb. The next emitted list should preserve order.
- evidence: read
- severity: medium
- size: design
- cause: group constraints frozen while edited parts rebase onto the live list
- confidence: sure

## Curved thumb removal underestimates tick length declared in relative units
- where: packages/ui/src/components/Slider/sliderGeometry.ts:100 (reachOf)
- scenario: On a curved slider with visible ticks and default band thickness, set the documented --rp-tick-length to 2rem with a 16px root font. The drawn ticks are 32px and the band is 16px. The px-only parser substitutes 14px for the tick length, so a release 30px off the centerline deletes the thumb when onRemoveThumb accepts. The removal threshold computed from the actual tick length is 48px.
- evidence: read
- severity: low
- size: function
- cause: unresolved custom property read falls back to a fixed pixel length
- confidence: sure

## Slider callbacks promise to preserve numeric subtypes that edits replace
- where: packages/ui/src/components/Slider/types.ts:174 (SliderProps)
- scenario: An editor starts with a thumb of type { id: string; value: 0 | 100 } and configures a 0–100 slider with a step of 1. The props accept that thumb type and onChange receives the same declared type. Pressing ArrowRight from 0 emits value 1, so callers using the value as a two-state discriminant receive an impossible state. The output type should reflect the editable numeric value or the API should reject the narrowed input type.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.tsx, packages/ui/src/components/Slider/thumbParts.ts
- size: design
- cause: editable value subtype preserved in callback signature
- confidence: sure

## Files read

packages/ui/src/components/Slider/paintGradientCurve.tsx
packages/ui/src/components/Slider/paintGradientTrack.module.css
packages/ui/src/components/Slider/paintGradientTrack.tsx
packages/ui/src/components/Slider/placeTogether.ts
packages/ui/src/components/Slider/regionDrag.ts
packages/ui/src/components/Slider/regionPlace.ts
packages/ui/src/components/Slider/sliderDrags.ts
packages/ui/src/components/Slider/sliderGeometry.ts
packages/ui/src/components/Slider/sliderSlop.module.css
packages/ui/src/components/Slider/stackAlong.ts
packages/ui/src/components/Slider/staggerRows.ts
packages/ui/src/components/Slider/stops.ts
packages/ui/src/components/Slider/tagged.ts
packages/ui/src/components/Slider/testing/stubRect.ts
packages/ui/src/components/Slider/thumbDragValues.ts
packages/ui/src/components/Slider/thumbDrags.ts
packages/ui/src/components/Slider/thumbEvent.ts
packages/ui/src/components/Slider/thumbKey.ts
packages/ui/src/components/Slider/thumbKeys.ts
packages/ui/src/components/Slider/thumbParts.ts
packages/ui/src/components/Slider/thumbPile.ts
packages/ui/src/components/Slider/types.ts

<!-- done: 10 findings, files read: 22 -->
