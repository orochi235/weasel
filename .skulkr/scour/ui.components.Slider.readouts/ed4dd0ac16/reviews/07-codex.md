## One empty curved readout disables collision avoidance for every thumb
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:47 (ReadoutsAlong)
- scenario: Give three nearby thumbs a custom renderReadout that returns null for the first thumb and text for the other two. The first span has zero width, so the effect resets all drops to zero and exits, leaving the two visible labels overlapping. The visible readouts should still be stacked.
- evidence: read
- severity: medium
- size: function
- cause: all-or-nothing box measurement
- confidence: sure

## Curved readout rows go stale when a CSS track metric changes
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:55 (ReadoutsAlong)
- scenario: Place two fixed-size readouts close together on the outside of a circular slider with fixed-size dot thumbs and set trackHeight to a CSS custom property. Start with a thick band where their first-row boxes clear, then shrink the band through the property alone. The CSS transform pulls both labels toward the circle, where they can overlap. Neither the labels nor the dots resize, so the resize observers never recompute the rows after the move.
- evidence: read
- severity: medium
- size: design
- cause: size-only observation of transform-dependent layout
- confidence: sure

## Oversized curved dot thumbs cover the stop labels and readouts
- where: packages/ui/src/components/Slider/Slider.module.css:352 (.curved .stopLabel)
- scenario: Set thumbShape to dot and thumbSize to 80 on an arc with an 8px track, a labeled stop under the thumb, and a below-thumb readout. The thumb extends 40px from the centerline. The stop label starts 11px out and the readout starts one label height farther out. The thumb paints over both. The labels should clear the thumb as they do on the straight track.
- evidence: read
- severity: medium
- size: design
- cause: curved label offsets ignore dot overhang
- confidence: sure

## Below-thumb text intercepts presses inside the track's hit slop
- where: packages/ui/src/components/Slider/Slider.module.css:169 (.readoutBelow)
- scenario: On a straight slider with trackClick set to move-nearest and a 100px-wide text readout below a thumb, press 30px to the side of the thumb and 5px below the track. That point is within the track's 6px hit slop and well outside the thumb's hit slop. The readout starts 4px below the track and takes the press before the track can move the thumb.
- evidence: read
- severity: medium
- size: line
- cause: default readout intercepts pointer events
- confidence: sure

## Playground adds thumbs outside its edited range
- where: packages/ui/src/components/Slider/Slider.stories.tsx:353 (withThumbInWidestGap)
- scenario: Start with the default values 0, 0.5 and 1, change Max to 0.2, then press Add. The saved values are left outside the new domain and the widest-gap calculation still considers them. It adds 0.25, which renders at the right endpoint alongside the 0.5 and 1 thumbs. The new thumb should occupy the available gap inside the current track.
- evidence: read
- severity: medium
- size: function
- cause: stale thumb values used as domain edges
- confidence: sure

## Editing the log-region domain can collapse the region it demonstrates
- where: packages/ui/src/components/Slider/Slider.stories.tsx:269 (RegionsOnALogScale)
- scenario: Change Min to 200 while Max is 1000. Both stored thumbs, 10 and 100, clamp to the left edge visually, so the middle region has no width and cannot be dragged. The example's editable domain should keep its two thumbs inside the range and leave a visible middle region.
- evidence: read
- severity: medium
- size: function
- cause: domain validation ignores the controlled thumbs
- confidence: sure

## The log-domain fallback can throw on a finite Min
- where: packages/ui/src/components/Slider/Slider.stories.tsx:260 (logDomainOf)
- scenario: Enter 1e306 in Min while Max remains 1000. The fallback multiplies Min by 1000, yielding Infinity, and logScale rejects the resulting domain. The story's domain helper should keep the domain finite as the controls change.
- evidence: read
- severity: low
- size: line
- cause: unchecked overflow in fallback maximum
- confidence: sure

## An empty straight readout can reserve an extra row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:24 (stagger)
- scenario: Give two thumbs the same value and return text for the first readout and null for the second. The zero-width second span falls inside the text span and is assigned to row two. The row container reserves two full text heights for one visible label.
- evidence: read
- severity: low
- size: function
- cause: empty boxes participate in collision and height calculations
- confidence: sure

## The log-region story lets its thumbs cross and erase the draggable region
- where: packages/ui/src/components/Slider/Slider.stories.tsx:268 (RegionsOnALogScale)
- scenario: Switch Constraint to free and drag the 10 thumb past the 100 thumb. The middle region still runs from the first array entry to the second, so its absolute positioning insets now consume more than the whole rail and its width collapses. A story demonstrating a draggable region should keep the thumb list in value order.
- evidence: read
- severity: medium
- size: line
- cause: story exposes a constraint incompatible with ordered regions
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 9 findings, files read: 7 -->
