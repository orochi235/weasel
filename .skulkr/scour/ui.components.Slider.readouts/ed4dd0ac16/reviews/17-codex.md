## Inline readouts print separators for empty entries
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:10 (ReadoutsInline)
- scenario: Use a custom renderer that returns null for the first thumb and "75%" for the second. The inline row shows "/ 75%" with a leading separator. Hiding a readout should leave the visible value by itself, as below-thumb placement does.
- evidence: read
- severity: low
- size: function
- cause: separators follow thumb indices instead of rendered entries
- confidence: sure

## Curved slider rules leak into nested straight sliders
- where: packages/ui/src/components/Slider/Slider.module.css:340 (curved thumb, tick and stop-label rules)
- scenario: Return a straight slider in a curved slider's custom thumb renderer, using the documented fresh RunScope for independently laid-out contents. The outer curved selectors reach the inner thumbs, ticks and labels and apply curved geometry. In particular, the inner thumb loses its straight centering margin and gets curved height and positioning declarations. It should keep its straight layout.
- evidence: read
- severity: medium
- size: function
- cause: curved part selectors match descendants across slider roots
- confidence: sure

## Narrow inline readouts can break across lines
- where: packages/ui/src/components/Slider/Slider.module.css:182 (readoutInline)
- scenario: Bring the Playground to a narrow container with eight thumbs and select inline-after. The spaces around each separator allow line breaks when the flex item shrinks, so values and separators can land on different lines. The inline placement is described as keeping the readouts on one line beside the track.
- evidence: read
- severity: low
- size: line
- cause: inline readout permits wrapping under flex shrink
- confidence: sure

## Thumb Fit exposes a control that neither slider uses
- where: packages/ui/src/components/Slider/Slider.stories.tsx:253 (ThumbFit)
- scenario: Change the visible thumbFit control in the Thumb Fit story. Both sliders keep their original fit because each instance overwrites the supplied arg. The side-by-side comparison should hide the control that it fixes for both instances.
- evidence: read
- severity: low
- size: line
- cause: hardcoded comparison props shadow an inherited story control
- confidence: sure

## Inward curved readouts can cover thumbs across the track
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:34 (ReadoutsAlong)
- scenario: Use an inward-facing ring around a compact dial with a 15px track radius and two dot thumbs opposite each other. With no stop labels the first row starts about 24px along the inward normal at default metrics. The thumb across the ring is 30px away and occupies roughly 23–37px along that normal. A readout at the first thumb can land directly on the other thumb. Readout placement should account for the thumb it crosses.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/alongBox.ts
- size: design
- cause: collision checking omits thumbs away from the readout's own anchor
- confidence: likely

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
