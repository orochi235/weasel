## Inline readouts print separators for values the caller hides
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:10 (ReadoutsInline)
- scenario: On a two-thumb slider, a custom renderReadout returns null for the first thumb and "75%" for the second → inline-after displays "/ 75%"; below-thumb displays only "75%". The separator should appear only between displayed values.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: separator follows thumb index
- confidence: sure

## An empty inline readout still shortens the track
- where: packages/ui/src/components/Slider/Slider.module.css:182 (.readoutInline)
- scenario: A single-thumb slider uses a renderReadout that returns null until a value can be shown → its empty inline flex item still consumes the row gap plus its own start margin, shrinking the track. An empty below-thumb readout collapses its reserved space.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsInline.tsx
- size: function
- cause: spacing on an empty flex item
- confidence: sure

## A curved slider applies its stop-label and thumb layout to nested straight sliders
- where: packages/ui/src/components/Slider/Slider.module.css:340 (.curved descendant rules)
- scenario: A curved slider's custom readout renders a second, straight slider under RunScope fresh. The outer slider's .curved rules still match the inner thumb and stop-label layer → the thumb loses its normal positioning and the labels move into the rail instead of sitting under it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curved selectors cross slider roots
- confidence: sure

## The Thumb count control appears in stories that ignore it
- where: packages/ui/src/components/Slider/Slider.stories.tsx:59 (meta)
- scenario: Open Single and change Thumb count from 3 to 5 → the same single thumb remains. Forge builds the control from the shared meta, while only Playground consumes the argument.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Playground control registered globally
- confidence: sure

## Switching the magnetic stops story to strict leaves its thumb between detents
- where: packages/ui/src/components/Slider/Slider.stories.tsx:74 (keptTo)
- scenario: Open EvenMagneticStops at its initial value of 1.3 and select strict in the Snap control → the thumb and readout still show 1.3 between the 1× and 2× stops until the thumb is moved. The story should give the strict slider an initial value on a surviving stop when that control changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story state ignores snap and stops
- confidence: sure

## The Thumb fit control has no effect in the ThumbFit story
- where: packages/ui/src/components/Slider/Slider.stories.tsx:253 (ThumbFit)
- scenario: Open ThumbFit and change its inherited Thumb fit control → both example sliders retain their hard-coded fit. The comparison should hide that control, as it always presents both settings.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared control overridden in both examples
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
