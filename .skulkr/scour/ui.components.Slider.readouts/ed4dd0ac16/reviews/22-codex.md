## A wrapped inline readout reserves space for stop labels twice
- where: packages/ui/src/components/Slider/Slider.module.css:47 (.row > .readoutInline)
- scenario: Use EvenMagneticStops in a narrow panel so the inline readout wraps, with labeled stops shown. The track's bottom margin already reserves all the space occupied by the stop labels before the next flex line. The readout on that line adds the same bottom margin again, leaving a band of empty space beneath the value. The readout needs the compensating margin only when it shares a line with the track.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsInline.tsx
- size: function
- cause: unconditional compensation on both flex lines
- confidence: sure

## Interior stop labels can spill past the edge of a straight slider
- where: packages/ui/src/components/Slider/Slider.module.css:292 (.stopLabel)
- scenario: In a 160px slider from 0 to 100, give the stop at 5 a label such as "Ready to publish" and leave the other stops unlabeled. The label fits inside the track but is centered about 15px from the left edge, so much of it extends into the neighboring column or is clipped by the panel. Only exact endpoint labels get the inward correction. A label that fits within the track should stay inside it regardless of how close its stop is to the end.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: end clamping applies only at the exact endpoints
- confidence: sure

## Empty stop labels leave a text-height gap before the readouts
- where: packages/ui/src/components/Slider/Slider.module.css:279 (.withStopLabels > .row)
- scenario: A straight slider uses stops with `label: showLabels ? 'Minimum' : null` and `label: showLabels ? 'Maximum' : null`, with below-thumb readouts. Turning off the labels still leaves a full line plus the stop-label gap above the readouts. The marks code mounts the label layer for null labels and reports null when its measured height is zero, so the row falls back to reserving a text line even after measuring. It should reclaim the label space once nothing is drawn.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderMarks.tsx, packages/ui/src/components/Slider/SliderBody.tsx
- size: function
- cause: zero measured height and missing measurement share a fallback
- confidence: sure

## A single long inline value overflows even after it wraps below the track
- where: packages/ui/src/components/Slider/Slider.module.css:225 (.readoutItem)
- scenario: In a 120px property column, a custom inline readout returns "Automatic based on document settings". The value moves to its own flex line, but the whole value is an unbreakable inline-block and its parent has no smaller minimum width. The value still extends into the next column or gets clipped. The readout needs a way to fit an individual value when moving the whole line below the track is insufficient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value boxes impose an unbounded minimum width
- confidence: sure

## A global border-box reset can collapse the face of a thin straight track
- where: packages/ui/src/components/Slider/Slider.module.css:56 (.track)
- scenario: Set Track height to 2px in a straight Slider story under labkit's `.lk-root` border-box reset. The two 1px borders consume the entire specified height, leaving the rail, ticks and custom painted face with zero height. The same Slider mounted without that reset has a 2px face. The track needs a consistent box model for its height and for the minimum-width calculation, which subtracts its borders.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: track dimensions assume content-box without setting it
- confidence: sure

## An oversized below-thumb value is centered on the very end of the track
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:47 (stagger)
- scenario: Put a thumb at 0 on a 120px slider and return a 140px-wide localized value label. Instead of shifting the value inward, the oversized branch leaves it centered on the end thumb, so most of the label spills outside the control and can be clipped by its panel. Fit or wrap the label to the available width, or at least shift it inward so the unavoidable excess is limited to its 20px overrun.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: oversized values bypass edge correction entirely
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
