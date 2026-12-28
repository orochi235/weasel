## A slider mounted in a hidden panel can keep an empty inline readout in the flex row
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:33 (ReadoutsInline)
- scenario: Mount a single-thumb slider with inline-after and a renderReadout that returns null inside a panel initially styled display:none. Reveal the panel through an ancestor DOM or CSS update without rerendering the slider. markShown initially counts the value as shown because the line has no offset parent. The sole observed item has an empty 0×0 box both before and after revealing, so it can give no resize notification. The empty line then participates in flex layout and takes the column gap from the track. It should go out of flow just as it does when mounted in an already visible panel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observing the empty item without observing a box that measures when the slider becomes visible
- confidence: likely

## A global border-box reset reduces the inline track floor by both borders
- where: packages/ui/src/components/Slider/Slider.module.css:56 (.track)
- scenario: Use the slider under the universal border-box reset in apps/draw/src/page.css. Give an inline readout and its gap enough room to leave 63px for the track. The track's 62px border-box minimum allows it to stay beside the readout, even though the documented 64px minimum includes the borders and should move the readout below. The same layout with content-box wraps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: content-box arithmetic without a local box-sizing declaration
- confidence: sure

## A wide stop label can spill outside the track when its stop moves just off the end
- where: packages/ui/src/components/Slider/Slider.module.css:310 (.stopLabel[data-edge])
- scenario: Use a 200px straight slider with stopLabels="ends" and a roughly 100px-wide label at the first usable stop. Widen the numeric domain so this stop moves from fraction 0 to fraction 0.05. SliderMarks removes data-edge although the label is still the first displayed stop. The centered label now extends roughly 32px past the track and can overlap the neighboring control or be clipped by its container. The label should shift in by the overflow, as it did at fraction 0.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: edge correction only at exact endpoint fractions
- confidence: sure

## Ordered strict story controls can stack two thumbs even with a spare detent
- where: packages/ui/src/components/Slider/Slider.stories.tsx:80 (keptTo)
- scenario: Open LabeledStopsWithTwoThumbs, set Snap to strict, and raise Min from 0.25 to 1.2. The two usable stops are now 2 and 4, but both thumbs are assigned to 2 by the independent clamp-and-snap pass. Sorting leaves them coincident. The story can keep both thumbs on distinct, ordered detents by putting the second at 4.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapping independently before sorting without considering occupied stops
- confidence: sure

## An inward-facing readout can cover the opposite side of a small ring
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:45 (ReadoutsAlong)
- scenario: Use the 30px inward-facing ring geometry from Slider.readoutsAlong.browser.test.tsx with a single thumb and no labels, and give its readout a 10px-high box with a 13px line height. With the default clearance the box starts 24px inward from the thumb and extends to 34px, across the centerline of the opposite side at 30px. With no other thumb or label there, the stack keeps the readout in row zero, on top of the opposite band. It should clear the band as well as the thumbs and labels.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/stackAlong.ts, packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: fixed obstacles include thumb and label boxes but omit the band
- confidence: likely

## The curved slider stories overflow narrow preview columns
- where: packages/ui/src/components/Slider/Slider.stories.module.css:1 (.lens)
- scenario: Open ZoomAlongALensRim or HueAlongADial in a Forge preview whose usable column is 220px. The lens is fixed at 240px plus its borders, so part of the curve and the slider can extend outside the preview column. The lens should scale down to the available width while staying square.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed lens dimensions without a width cap
- confidence: sure

## Editing the Single story's Min above Max makes its slider immovable
- where: packages/ui/src/components/Slider/Slider.stories.tsx:100 (Wrapper)
- scenario: In Single, set Min to 2 using the unbounded numeric control while Max remains 1. keptTo clamps the thumb to 2 and Wrapper passes the crossed bounds through. Both ends of the thumb's reachable range then resolve to 2, and drag and keyboard edits stay at 2. The story should reject the crossed edit or pass an ordered domain so that an ordinary control edit does not strand the slider.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent bound controls are passed through without checking their order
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

<!-- done: 7 findings, files read: 8 -->
