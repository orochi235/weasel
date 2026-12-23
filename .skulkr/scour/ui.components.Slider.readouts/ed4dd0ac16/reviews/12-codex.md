## An empty straight readout can push visible text onto a second row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:27 (stagger)
- scenario: Render a 40px-wide below-thumb readout for only the second thumb by returning null for the first. Drag the first thumb to 22px left of the second. Its zero-width span is sorted first and ends 2px before the visible readout's left edge. The 4px collision gap makes the only visible text move to the second row, leaving a blank line above it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsBelow.tsx
- size: function
- cause: zero-width spans get collision slots
- confidence: sure

## Changing the Playground thumb count interrupts a drag on a thumb that survives
- where: packages/ui/src/components/Slider/Slider.stories.tsx:353 (evenlySpacedThumbs), packages/ui/src/components/Slider/Slider.stories.tsx:360 (withThumbInWidestGap)
- scenario: Hold the rightmost thumb in the three-thumb Playground and use a second touch to add a thumb. The story keeps the held thumb in its state, but its thumbs have no IDs. Slider's thumb locator stops resolving any ID-less thumb once the list length changes, so further movement stops updating the held thumb. The surviving thumb should stay held across the count change.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: function
- cause: missing stable thumb IDs in a mutable list
- confidence: sure

## Straight endpoint readouts spill out of a slider even when they fit inside its width
- where: packages/ui/src/components/Slider/Slider.module.css:162 (.readoutBelow)
- scenario: Put a 120px slider in an overflow-hidden property panel and render a 60px-wide currency readout for its minimum thumb. The default rail centers that thumb roughly 8px from the left, and the readout's unconditional half-width translation puts roughly 22px of the amount outside the panel. The amount fits inside the slider and should remain readable at the endpoint, like a straight stop label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsBelow.tsx, packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: endpoint placement centers text without a boundary check
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 3 findings, files read: 7 -->
