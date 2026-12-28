## Inline readouts reserve the stop-label height twice when they wrap below the track
- where: packages/ui/src/components/Slider/Slider.module.css:46 (.row > .track and .row > .readoutInline)
- scenario: Use a 160px slider with labeled stops and a 120px inline readout, as in the browser test for clearing the labels. The readout wraps onto a second flex line. The track's bottom margin already puts that line below the labels, but the readout's own bottom margin reserves the same label height again below the last line. The slider should end after the readout without a second label allowance.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the same margin is applied to both flex items even when they occupy separate lines
- confidence: sure

## A slider narrower than its thumb can keep space for empty below-thumb readouts
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:39 (stagger)
- scenario: Set the slider width and dot thumb size to 32px, use inside fit, and return null from renderReadout. The row's two 17px margins consume its entire width, so its offsetWidth is zero even though the slider is laid out. The empty-state check keeps a line of height and top spacing for the readout. A laid-out slider with no visible readout should collapse that row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero available row width is treated as proof of no layout
- confidence: sure

## The log-scale story can label two different region edges with the same value
- where: packages/ui/src/components/Slider/Slider.stories.tsx:301 (regionEdge)
- scenario: Keep the story's 1–1000 domain and use its Step control to reach neighboring values such as 100 and 100.05. For both edges regionEdge requests zero decimal places, so both format as 100. The precision should distinguish the two edge values as the function promises.
- evidence: read
- severity: low
- fix:
- size: function
- cause: precision comes from the domain and one endpoint without considering the region's span
- confidence: sure

## A zero-width inline readout can still make its row taller
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:16 (markShown)
- scenario: Give two thumbs custom inline readouts. Have one render a number and the other render two line breaks, for example when there is no value text but its multiline component still emits its breaks. The second value has zero width and is excluded from separator placement, but its inline-block item stays in flow and keeps its line boxes. The otherwise single-line readout gets taller even though the empty value is documented to take no room.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: empty items are omitted from separator selection but still participate in layout
- confidence: sure

## The paired stories give equivalent sliders indistinguishable accessible names
- where: packages/ui/src/components/Slider/Slider.stories.tsx:258 (ThumbFit)
- scenario: Tab through ThumbFit with a screen reader. The inside and overhang versions have the same inherited "slider" name, identical values and no labels to identify which version has focus. RightToLeft at line 389 gives its straight and curved versions the same name and value as well. Each example should expose which variant the focused slider demonstrates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: variants inherit the same generic accessible name
- confidence: sure

## A border-box reset changes when the inline readout wraps
- where: packages/ui/src/components/Slider/Slider.module.css:56 (.track)
- scenario: Embed a 40px slider on a page with the common universal box-sizing: border-box reset and give it an inline readout. When the readout wraps, the track's minimum outer width is calculated as 38px, even though the rule promises to cap the track's outer minimum at the full 40px. Near the wrap threshold on a wider slider, the same error allows a readout to stay beside a 62px track when the declared outer minimum is 64px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the track subtracts its borders without declaring the content-box sizing its calculation assumes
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
