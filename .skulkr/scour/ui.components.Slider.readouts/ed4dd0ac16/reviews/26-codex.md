## An inward arc readout can overlap the track border or an opposite tick
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:22 (insideBand)
- scenario: On an inward-facing arc of radius 30px with a 14px face, a readout whose farthest corner lands 22.5px from the center passes the 23px inner-radius check. The border uses a 16px stroke, so the visible opening ends at 22px. On a default 20px-radius inward ring, a 12px-high, 8px-wide readout starts 23px inward and reaches 15px past the center. A bare stop tick opposite the thumb reaches 7px in from the ring, overlapping the readout at radii 13–15px. The face-only check accepts the readout in both cases.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBand.tsx, packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: clearance uses the face stroke alone
- confidence: sure

## A CSS-only band thickness change can leave a readout on the wrong side
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:85 (ReadoutsAlong)
- scenario: On an inward-facing 30px-radius arc with the default 14px tick length, change the CSS track height from 2px to 14px without a React render. A readout with a corner 26px from the center fits inside the thin band and intersects the thicker one. The reach probe and thumbs stay the same size because their reach is already 14px, and the readout and stop labels need not resize. The old side remains until another layout trigger.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: the observer measures track reach while the side decision also depends on face thickness
- confidence: sure

## Readouts can land on another arm of a curved track
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (insideBand)
- scenario: Put a slider on an Along custom path with two horizontal arms about 24px apart, connected at one end. Place one thumb midway along the upper arm. At the default metrics its readout extends down into the lower arm's stroke. There are no other thumbs or stop labels to trigger a move, and the band clearance test is skipped for the path, so the text stays over the lower arm.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: design
- cause: band clearance only models a circular opening
- confidence: sure

## ThumbFit loses its end-thumb comparison when the domain expands
- where: packages/ui/src/components/Slider/Slider.stories.tsx:269 (ThumbFit)
- scenario: Open ThumbFit and change Max from 1 to 2. Both upper thumbs stay at value 1 in the middle of their tracks. The story no longer shows the flush versus overhanging thumb at the right edge of the ramp.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the comparison seeds its thumbs with fixed values
- confidence: sure

## Playground adds a thumb outside the domain used by evenly spaced stops
- where: packages/ui/src/components/Slider/Slider.stories.tsx:446 (PlaygroundView)
- scenario: Render Playground with its default 0–1 bounds and three thumbs, with evenly spaced stops at 0.4, 0.5 and 0.6. The thumbs are kept to the stop span, but Add still considers gaps out to 0 and 1. It picks a midpoint outside the stop span, which the next render clamps onto an existing end thumb although there are free gaps inside the track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: thumb insertion uses the raw bounds instead of the effective stop span
- confidence: sure

## The log-scale story normalizes strict stops by linear value distance
- where: packages/ui/src/components/Slider/Slider.stories.tsx:74 (keptTo)
- scenario: Render RegionsOnALogScale with stops at 1, 25, 100 and 1000, initially magnetic. The first thumb starts at 10. Switch to strict. The story moves that thumb to 1 since its numeric distance is 9 versus 15 for 25. A press at the same place on the strict log track would choose 25, which is closer along the track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story normalization uses the even-stop mapping when enabled and otherwise ignores the scale
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/ReadoutsInline.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 6 findings, files read: 8 -->
