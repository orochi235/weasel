## Inline readouts print separators for suppressed values
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:9 (ReadoutsInline)
- scenario: A two-thumb slider uses renderReadout to return null for the first thumb and "75%" for the second. The visible readout starts with " / ", although only one value is displayed. If both return null, the slash alone still takes space beside the track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separators follow thumb indexes instead of visible values
- confidence: sure

## A straight slider nested inside a curved slider gets curved thumb and mark styles
- where: packages/ui/src/components/Slider/Slider.module.css:340 (.curved descendant selectors)
- scenario: A curved slider renders a straight slider inside its custom thumb content. The inner slider's thumbs and marks match the outer curved root's descendant rules. Its straight thumbs lose their centering margin and get the curved height and transform declarations, and its stop-label layer loses the below-track position. The inner slider should follow its own straight geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curved style selectors cross slider roots
- confidence: sure

## Nested sliders inherit the outer slider's explicit track and thumb dimensions
- where: packages/ui/src/components/Slider/Slider.module.css:1 (.root)
- scenario: A straight slider with trackHeight={8} and thumbSize={32} renders a second slider in a region without passing either dimension to it. The inner slider inherits the outer root's custom properties and draws an 8px track with a 32px thumb instead of using its own 24px and 14px defaults. Its rail and below-thumb readout insets also use the inherited thumb width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prop-backed dimension variables inherit across slider roots
- confidence: sure

## Editing Min on the even-stop story can put a readout and its thumb at different values
- where: packages/ui/src/components/Slider/Slider.stories.tsx:74 (keptTo)
- scenario: In EvenMagneticStops, leave the initial thumb at 1.3 and raise Min to 1.1. Only the 2× and 4× stops remain, so the even track starts at 2. The story keeps 1.3 because it is within the raw Min and Max, and the slider draws that thumb on the 2× stop with a 1.3 readout. The story should keep its controlled thumb within the effective span after changing the controls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story clamps against raw controls instead of the effective stop span
- confidence: sure

## The Thumb Fit control has no effect in the ThumbFit story
- where: packages/ui/src/components/Slider/Slider.stories.tsx:246 (ThumbFit)
- scenario: In ThumbFit, use the inherited thumbFit control to switch between inside and overhang. The story renders both modes side by side and overwrites the selected value on both sliders. The control should be hidden in this comparison, as the fixed domain controls are in the curved stories.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited control for a prop the story fixes on both sliders
- confidence: sure

## Curved readouts can move without triggering a restack when their fallback line height changes
- where: packages/ui/src/components/Slider/Slider.module.css:409 (.reachProbe)
- scenario: On a curved slider without stop labels, supply fixed-size block badges as readouts for two nearby thumbs and switch the surrounding theme's --wzl-leading-tight via CSS. The badges keep their measured dimensions, but the 1lh in their transforms moves them along their normals. The reach probe uses 0px for that same term and keeps its size, so the observer can leave the old stacking in place even as the badges move closer together.
- evidence: read
- severity: low
- fix:
- size: line
- cause: probe and readout transforms measure different fallback offsets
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
