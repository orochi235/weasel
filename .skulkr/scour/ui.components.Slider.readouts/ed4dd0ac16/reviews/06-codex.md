## An empty curved readout prevents all other readouts from stacking
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:47 (ReadoutsAlong)
- scenario: Give two nearby thumbs visible labels and return null from renderReadout for a third thumb. The empty span has zero width, so restack resets every drop to zero and returns, leaving the two visible labels overlapping. The visible labels should still stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one unmeasurable child aborts the whole layout
- confidence: sure

## Curved labels can overlap a large dot thumb
- where: packages/ui/src/components/Slider/Slider.module.css:351 (.curved .stopLabel)
- scenario: Use a curved slider with a 64px dot thumb, a 7px band and a labeled selected stop. The dot reaches 32px along the normal, but the stop label starts at half the 14px default band reach plus the small spacing token, inside the dot. With below-thumb readouts the same band-based offset can also start a normal one-line readout inside the dot. Labels should clear the thumb.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curved label offsets omit dot radius
- confidence: sure

## A curved readout can still collide in its newly added row
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:48 (ReadoutsAlong)
- scenario: Put 12px-high readouts at the two ends of a 66px-diameter top semicircle with overhanging thumbs and default metrics. The readouts step inward, so their initial centers are 8px apart (66px minus twice the 29px center offset). The second readout drops by 16px, crossing the other center and ending 8px away on its other side. The boxes still overlap because stackAlong accepts a newly created row without checking it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/stackAlong.ts
- size: function
- cause: new row assumed clear despite converging normals
- confidence: sure

## A stop label that grows can leave curved readouts overlapping
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:55 (ReadoutsAlong)
- scenario: On a 78px-diameter top semicircle with overhanging thumbs and 12px-high readouts at both ends, let a stop label grow from 12px to 18px after layout, such as when its child icon loads. The stop-label observer writes the new height to --rp-stop-labels-h. Both readouts move 6px inward without resizing; their center separation goes from 20px to 8px. The readouts now overlap and stay that way until another render or readout resize.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: resize subscription misses changes to the placement offset
- confidence: sure

## Empty straight readouts still reserve a text row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:21 (stagger)
- scenario: Remove the last thumb from a below-thumb slider, or return null for every custom readout. The row clears its inline height and exits on the empty measurements, leaving the stylesheet's full line height and top margin reserved for invisible content.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: empty layout shares the fallback for unmeasurable content
- confidence: sure

## Neighboring stop labels can overprint on a straight track
- where: packages/ui/src/components/Slider/Slider.module.css:245 (.stopLabel)
- scenario: On a 260px-wide slider with stops at 0, 0.05 and 1 labeled “None”, “Light” and “Full”, the first two labels are about 12px apart before edge clamping. Both are drawn on the same baseline and the left label is shifted right by edge clamping, so the two words overprint. The labels need enough separation to be legible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderMarks.tsx
- size: design
- cause: fixed single-row stop label layout
- confidence: sure

## Shrinking the Playground range can put newly added thumbs outside it
- where: packages/ui/src/components/Slider/Slider.stories.tsx:353 (withThumbInWidestGap)
- scenario: Start with the default thumbs at 0, 0.5 and 1, set Max to 0.2, then click Add. The gap calculation still includes 0.5 and 1 and inserts 0.25 into the first widest gap. That new thumb is outside the active range; its position clamps to the right end while the below-thumb readout says 0.25.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale out-of-range thumbs participate in gap selection
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 7 findings, files read: 7 -->
