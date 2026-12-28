## Inward curved readouts can cover the opposite side of the track
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:45 (ReadoutsAlong)
- scenario: Put a single thumb on a 30px inward-facing ring with `thumbFit="overhang"`, default curved metrics, and a normal one-line below-thumb readout. The readout starts roughly 23px along the inward normal and extends past 30px, where the opposite side of the band sits. With no stop labels or second thumb, the collision pass accepts row zero and draws text across the band. The readout should clear the band even where it has no thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/stackAlong.ts
- size: design
- cause: the collision pass considers labels and thumbs but omits the band
- confidence: likely

## A tall below-thumb readout adds its height to every row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:50 (stagger)
- scenario: Give three nearby thumbs custom readouts 12px, 12px, and 60px tall, with overlapping horizontal spans and the tall readout last in left-to-right order. The row tops are 0px, 60px, and 120px and the row reserves 180px. Packing the same three rows using the height of each row puts their tops at 0px, 12px, and 24px and reserves 84px.
- evidence: read
- severity: low
- size: function
- cause: one global maximum is used as every row's height
- confidence: sure

## Wrapped inline readouts reserve stop-label space a second time
- where: packages/ui/src/components/Slider/Slider.module.css:46 (.row > .readoutInline)
- scenario: On a 160px-wide slider with labeled stops and a 120px inline readout, the readout wraps beneath the track. The track's bottom margin already reserves the full label height and clearance before the readout. The readout's own bottom margin then reserves that same space again below the last line, leaving a blank strip that grows with multiline stop labels.
- evidence: read
- severity: low
- size: design
- cause: the side-by-side alignment margin is still applied on the wrapped flex line
- confidence: sure

## A single long inline value can force horizontal overflow after wrapping
- where: packages/ui/src/components/Slider/Slider.module.css:225 (.readoutItem)
- scenario: In a 160px property panel, return a plain-text custom readout such as `Current playback speed: 1.25 times normal` for one thumb. Flex moves the inline readout under the rail, but each value is a nowrap inline-block and the flex item's automatic minimum width includes that unbreakable box. The label still overflows the panel despite having natural break points. A value that cannot fit even on its own line should be able to wrap at those points.
- evidence: read
- severity: medium
- size: function
- cause: the whole value has an unbounded minimum width
- confidence: sure

## The log-scale story can label two different region boundaries with the same number
- where: packages/ui/src/components/Slider/Slider.stories.tsx:301 (regionEdge)
- scenario: In RegionsOnALogScale, set Min to 100 and Max to 110, then drag the two unquantized thumbs near each other around 105. Boundaries at about 105.01 and 105.04 both render as `105` because the helper uses one decimal for the entire domain. The two wide outer regions then show the same boundary even though a real interval lies between them.
- evidence: read
- severity: low
- size: function
- cause: label precision uses the whole domain instead of the distance between neighboring edges
- confidence: sure

## The story controls can produce a slider whose stated minimum exceeds its maximum
- where: packages/ui/src/components/Slider/Slider.stories.tsx:100 (Wrapper)
- scenario: In Single, leave Max at 1 and enter 2 in Min. The story's clamp pins the thumb to 2 but the wrapper still passes Min 2 and Max 1 to the slider. A drag toward the other end is clamped back to 2, leaving a displayed range that cannot be traversed. The editable controls should keep the range coherent, as the log-scale story already does for its domain.
- evidence: read
- severity: low
- size: function
- cause: story normalization clamps thumbs without normalizing the domain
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
