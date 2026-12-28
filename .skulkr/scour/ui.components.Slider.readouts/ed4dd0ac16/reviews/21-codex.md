## Curved readout stacks can land on the track across an inward arc
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:42 (ReadoutsAlong)
- scenario: Put several nearby thumbs with short readouts on a small inward-facing ring, with no thumb or stop label across from the cluster. As the readouts step inward, one can reach the opposite side of the ring. The fixed obstacles only include thumbs and labels, so a row on the opposite band is accepted when it clears those boxes and earlier readouts. The readout should clear the band there too.
- evidence: read
- severity: low
- fix:
- size: design
- cause: band omitted from collision obstacles
- confidence: likely

## A wrapped inline readout reserves stop-label height twice
- where: packages/ui/src/components/Slider/Slider.module.css:46 (.row > .readoutInline)
- scenario: Use a narrow slider with tall stop labels and an inline readout that wraps underneath. The track's bottom margin already reserves the stop-label height on the first flex line. The readout's own identical bottom margin reserves that height again below the second flex line, leaving dead space under the control. The extra reservation is only needed to align the readout when it shares the track's line.
- evidence: read
- severity: low
- fix:
- size: design
- cause: same bottom margin on both flex lines
- confidence: sure

## A border-box reset can wrap inline readouts later than the track minimum
- where: packages/ui/src/components/Slider/Slider.module.css:56 (.track)
- scenario: Use a consumer stylesheet with the common universal `box-sizing: border-box` reset. With a 64px track minimum, the track's minimum outer width becomes 62px because the rule subtracts both borders from a width that already includes them. At a row width 1px short of fitting the intended track minimum plus the gap and readout, the readout can stay beside the track and squeeze it below its minimum instead of moving underneath.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimum width assumes content-box sizing
- confidence: sure

## The dot readout story gives its numeric height control a CSS token
- where: packages/ui/src/components/Slider/Slider.stories.tsx:136 (DotWithReadoutsBelow)
- scenario: Open the story with its default track height. The slider receives the CSS token and renders a 4px track, but Forge builds a numeric range control from the inherited arg type. The numeric field discards the string, so it cannot represent the current height. The story needs a control that can represent its token default or a fixed token with the numeric control hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited numeric control for a CSS length
- confidence: sure

## The endless story's step control cannot return to its starting value
- where: packages/ui/src/components/Slider/Slider.stories.tsx:143 (EndlessEnd)
- scenario: Open EndlessEnd, whose initial step is 50ms, and move its Step control. The inherited range only emits values from 0.001 to 0.5, so a 50ms keyboard step becomes sub-millisecond and the control cannot restore 50ms or select another comparable step. The step control should use bounds appropriate to the story's millisecond domain.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited unit-interval step bounds
- confidence: sure

## Tightening an ordered strict story can put two thumbs on one detent
- where: packages/ui/src/components/Slider/Slider.stories.tsx:79 (keptTo)
- scenario: Open LabeledStopsWithTwoThumbs, choose strict snapping, and set Max to 0.5. There are still two detents, 0.25 and 0.5, but the initial thumbs at 0.5 and 2 both become 0.5. The readout shows two identical values if enabled and the thumbs pile up even though both can occupy legal distinct detents. The story's reconciliation should respect the same strict ordering it enforces during edits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snaps each thumb independently before sorting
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
