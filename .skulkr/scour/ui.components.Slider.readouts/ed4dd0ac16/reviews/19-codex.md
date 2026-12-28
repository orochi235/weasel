## Moving a wrapping readout inward changes the box after collision checks
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:54 (stagger)
- scenario: Put a custom wrapping sentence (`white-space: normal`) under a thumb near the right edge of a narrow LTR slider. The absolutely positioned span has auto width. At zero margin it shrink-wraps to the small space to the right of its anchor. The negative margin used to move it inward increases that space, so the span grows and loses lines after its width, height, and neighbors have been measured. It can still protrude past the right edge, and the row reserves the pre-move height. The resize callback repeats the same zero-margin measurement and shift.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: shrink-to-fit width changes when applying the measured margin
- confidence: sure

## Block custom readouts can lose their inline separators
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:14 (markShown)
- scenario: Render two inline readouts with each value supplied as a block-styled span, such as a badge with `display: block`. Each block contributes to its item's rendered width, but splits the inner inline value span into empty fragments. Measuring that inline span's offsetWidth can classify the visible value as empty. Its separator disappears, and when both are classified empty, the painted values are taken out of flow and no track space is reserved for them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: line
- cause: measuring an inline wrapper around block content
- confidence: likely

## Inward ring readouts can cover the track across the ring
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:43 (restack)
- scenario: Use the 30px inward ring from Slider.readoutsAlong.browser.test.tsx with a single thumb and a custom readout 20px tall. The readout starts roughly 24px down the inward normal and extends to about 44px. The track crosses that normal again at 30px, inside the painted readout. With no stop labels or other thumbs, the fixed obstacle list is empty and the readout stays at that offset.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the track itself is omitted from curved collision checks
- confidence: sure

## A wrapped inline readout reserves the stop-label height twice
- where: packages/ui/src/components/Slider/Slider.module.css:48 (.row > .readoutInline)
- scenario: On a narrow slider with two labeled stops, make the inline readout long enough to wrap under the track. The track's bottom margin supplies the clearance for the stop labels before the readout. The readout then applies that same margin again below itself, leaving a blank strip as tall as the labels plus their offset before the next control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: same-line alignment margin also applies on the wrapped line
- confidence: sure

## The log-scale story rounds away small changes to a region edge
- where: packages/ui/src/components/Slider/Slider.stories.tsx:301 (regionEdge)
- scenario: In RegionsOnALogScale at its default 1–1000 domain, drag the upper thumb slightly to the right of 100, such as to 100.3. The track is continuous and regionEdge uses zero decimal places around 100, so the middle and right labels still report that the split is at 100. The precision comes from the full domain span and stays the same when nearby values or small edits need more digits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: region-edge rounding ignores the precision of the editable values
- confidence: sure

## The story's range controls can make its thumb immovable
- where: packages/ui/src/components/Slider/Slider.stories.tsx:99 (Wrapper)
- scenario: In Single, change Min from 0 to 2 while leaving Max at 1. The story passes the crossed limits directly to Slider and keptTo clamps the thumb to 2. The Slider's clamp returns 2 for both Home and End and for every drag value. The visible controls can produce a stuck slider instead of keeping a usable range or showing that the edit crosses the bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independently editable bounds go to the slider without validation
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
