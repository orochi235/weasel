## A wrapped inline readout repeats the clearance for the track's stop labels
- where: packages/ui/src/components/Slider/Slider.module.css:47 (.row > .readoutInline)
- scenario: Narrow the EvenMagneticStops story until its readout wraps beneath the track. The track's bottom margin already clears the stop-label row before the readout starts. The wrapped readout then adds the same margin after itself, leaving a second stop-label row's worth of empty space before the next control.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unconditional clearance on both flex items
- confidence: sure

## A horizontal slider's below-thumb row loses alignment in vertical writing mode
- where: packages/ui/src/components/Slider/Slider.module.css:184 (.readoutsBelow)
- scenario: Put a straight slider with below-thumb values in a vertical-writing panel. The rail remains inset on the physical left and right, and the thumb fractions are still physical left percentages. The readout row instead applies its inset at the physical top and bottom, so a value away from the midpoint uses a different horizontal span than its thumb.
- evidence: read
- severity: low
- fix:
- size: line
- cause: logical margins paired with physical rail insets
- confidence: sure

## A curved readout can stay on the wrong side after a CSS-only band thickness change
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:85 (ReadoutsAlong)
- scenario: On an inward-reading ring, use a readout wide enough that its corners just clear the inner edge with a 4px band. Change the inherited CSS track height to 12px while the tick length stays at 14px and the slider does not render. The readout should switch outside once the inner edge intersects it. The probe, readout and thumb boxes keep their sizes because clearance still comes from the 14px tick length, so the inside-band test never runs again.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: observer tracks clearance but the placement test also depends on band thickness
- confidence: sure

## The log-scale story can label two distinct edges as the same value
- where: packages/ui/src/components/Slider/Slider.stories.tsx:315 (regionEdge)
- scenario: Set the RegionsOnALogScale controls to Min 1 and Max 2 with its default Step 0. Two neighboring thumbs can sit at 1.261 and 1.264 after a small drag, but both edge labels round to 1.26 because the formatter uses the entire domain width. The story's middle region then reports identical edges for a nonzero interval.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label precision uses the domain width instead of the distance between adjacent edges
- confidence: sure

## An inward readout can overlap the curved track's border
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:22 (insideBand)
- scenario: Use a narrow ring and a custom readout with a visible rectangular background. Size the readout so its farthest corner enters the inner border but clears the band face. The interior test accepts that placement and the readout paints over the border. The edge stroke extends 1px farther into the ring than the face stroke used by the test.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: interior test measures the face stroke instead of the visible edge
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
<!-- done: 5 findings, files read: 8 -->
