## An empty straight readout pushes visible text into another row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:27 (stagger)
- scenario: Two coincident thumbs use a custom renderer that returns text for one and null for the other, such as suppressing a duplicate value. The zero-width span still participates in collision placement, so the row reserves two lines for one visible label. Curved readouts already skip empty boxes.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: zero-width items participate in row packing
- confidence: sure

## Removing a thumb transfers custom readout state to its neighbor
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:61 (ReadoutsBelow)
- scenario: Render two thumbs with distinct IDs and use a stateful component of the same type for each custom readout, such as a label with a previous-value animation. Remove the first thumb. React reuses the first readout subtree for the surviving second thumb and unmounts that thumb's original subtree. The thumb itself preserves its identity, and the readout should follow it. Curved readouts use the same index key.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx, packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: readout keys omit thumb identity
- confidence: sure

## The Single story can display a value outside the edited domain
- where: packages/ui/src/components/Slider/Slider.stories.tsx:70 (Wrapper)
- scenario: Open Single and change Max from 1 to 0.2. The wrapper still controls the thumb at 0.4, so the thumb sits at the right end while the inline readout reports 0.4 for a range ending at 0.2. The story should reconcile its controlled value with the updated domain, as Playground does.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: controlled thumb state ignores domain edits
- confidence: sure

## A wide end stop label spills across the opposite edge of the track
- where: packages/ui/src/components/Slider/Slider.module.css:251 (stopLabel edge rules)
- scenario: Put a slider in a narrow settings column and give its minimum an ordinary label such as “Use system default” that is wider than the track. The left-edge transform anchors its left side, but white-space nowrap and the absence of a width limit let it extend past the right edge into adjacent content. Hiding a crowded stop label cannot prevent this when only the minimum has a label.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: edge clamp constrains position without constraining width
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 4 findings, files read: 7 -->
