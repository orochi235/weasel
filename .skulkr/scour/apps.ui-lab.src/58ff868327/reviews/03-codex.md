## The bar reports zero scroll offset whenever all visible items are partly clipped
- where: apps/ui-lab/src/bar/useBarMeasure.ts:68 (offsetOf)
- scenario: Use scroll mode, a 160 px box, an 18 px inset and a 10° sweep. The run is about 11 px long, shorter than a toolbar button. Scroll along it and the offset still reads 0 because no item can be wholly on the run.
- evidence: read
- severity: medium
- size: function
- cause: offset reconstruction requires a wholly visible item
- confidence: sure

## The Bar lab calculates positions from the wrong end in RTL
- where: apps/ui-lab/src/bar/BarArcView.tsx:34 (BarArcView)
- scenario: Run the story under RTL direction and select Too many, scroll. BarAlong uses useRowRun and reverses the run for RTL, but the lab projects the rendered centers onto the LTR run. An item near the reading start reports an along distance near the far end, and the reconstructed scroll offset uses that same wrong distance.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded default run direction
- confidence: sure

## Rounded item widths accumulate error in the bar's scroll readout
- where: apps/ui-lab/src/bar/useBarMeasure.ts:69 (offsetOf)
- scenario: Enable the labeled lead and scroll until later items are visible. The curved bar measures fractional layout widths, while the diagnostic sums each preceding item's integer offsetWidth. A lead with fractional text width introduces an offset error even when the rendered positions are correct.
- evidence: read
- severity: low
- size: line
- cause: mismatched width measurement
- confidence: sure

## The button export stays visible after it stops matching the tuned preview
- where: apps/ui-lab/src/button/ButtonLabView.tsx:63 (ButtonLabView)
- scenario: Export the tuned Button height, then change the height again or switch to Segmented. The displayed CodeBlock continues to show the old declarations, including the old target's file and rule after a switch, although the view presents it as the declarations for the current look.
- evidence: read
- severity: medium
- size: function
- cause: cached export text has no dependency on config
- confidence: sure

## Export gives no feedback when the clipboard write fails
- where: apps/ui-lab/src/button/ButtonLabView.tsx:41 (exportNow)
- scenario: Use Export deltas in a browser that denies clipboard permission. copyText resolves false, but the handler discards that result and the display is identical to a successful copy.
- evidence: read
- severity: low
- size: function
- cause: ignored clipboard result
- confidence: sure

## The button height and font exports target md even when the sample is drawn at sm
- where: apps/ui-lab/src/button/ButtonLabView.tsx:29 (Target)
- scenario: Render the story inside an sm ControlSize scope. The preview Button inherits sm and its inline height and font hooks still tune it. Export invokes the md-only mappings in buttonLabExport.ts, so applying the export leaves sm buttons unchanged.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/button/ButtonLabView.tsx
- size: line
- cause: implicit preview size with a fixed md export
- confidence: sure

## Unlinking the slider twins can restore an obsolete straight value or thumb list
- where: apps/ui-lab/src/slider/SliderArcView.tsx:22 (useTwinThumbs)
- scenario: Unlink the twins, move only the straight thumb to 80, then link them. Both now show the curved thumb's value. Unlink again without moving either twin. The straight thumb jumps back to 80 even though the user only changed whether future edits are shared. The same sequence can bring back a different thumb count after an unlinked add or remove.
- evidence: read
- severity: medium
- size: function
- cause: linking masks the old straight state without synchronizing it
- confidence: sure

## Reducing the segment count only temporarily replaces a dropped selection
- where: apps/ui-lab/src/segmented/SegmentsArcView.tsx:29 (SegmentsArcView)
- scenario: Select Rotate, lower Top bar segments to one, and raise it to four again. The bar shows Move while count is one, then jumps back to Rotate with no selection input. The equivalent count controls in the radio and tabs arc labs retain their new selection.
- evidence: read
- severity: low
- size: line
- cause: visible fallback is not stored
- confidence: sure

## The straight slider can be shorter than the length used for the comparison
- where: apps/ui-lab/src/slider/SliderArc.stories.module.css:15 (.line)
- scenario: Use a 420 px box and set start and end equal, producing a full circle of about 1169 px at the default inset. In a preview narrower than that, the flex column can shrink and the straight twin is capped at the section width. The arc keeps its fixed box size and full circumference, although the section title still promises equal lengths.
- evidence: read
- severity: low
- size: function
- cause: responsive max-width applies only to the straight twin
- confidence: likely

## Files read
apps/ui-lab/src/App.tsx
apps/ui-lab/src/app.css
apps/ui-lab/src/bar/BarArc.stories.module.css
apps/ui-lab/src/bar/BarArc.stories.tsx
apps/ui-lab/src/bar/BarArcView.tsx
apps/ui-lab/src/bar/barArcConfig.ts
apps/ui-lab/src/bar/useBarMeasure.ts
apps/ui-lab/src/button/ButtonLab.stories.module.css
apps/ui-lab/src/button/ButtonLab.stories.tsx
apps/ui-lab/src/button/ButtonLabView.tsx
apps/ui-lab/src/button/buttonLabConfig.ts
apps/ui-lab/src/button/buttonLabExport.ts
apps/ui-lab/src/common/Presets.tsx
apps/ui-lab/src/common/Readouts.tsx
apps/ui-lab/src/common/lab.stories.module.css
apps/ui-lab/src/common/labActions.tsx
apps/ui-lab/src/icons.gen.ts
apps/ui-lab/src/labTestSetup.ts
apps/ui-lab/src/main.tsx
apps/ui-lab/src/radio-group/RadioArc.stories.module.css
apps/ui-lab/src/radio-group/RadioArc.stories.tsx
apps/ui-lab/src/radio-group/RadioArcView.tsx
apps/ui-lab/src/segmented/SegmentsArc.stories.module.css
apps/ui-lab/src/segmented/SegmentsArc.stories.tsx
apps/ui-lab/src/segmented/SegmentsArcView.tsx
apps/ui-lab/src/slider/SliderArc.stories.module.css
apps/ui-lab/src/slider/SliderArc.stories.tsx
apps/ui-lab/src/slider/SliderArcView.tsx
apps/ui-lab/src/slider/sliderArcConfig.ts
apps/ui-lab/src/slider/useTwinMeasure.ts
apps/ui-lab/src/swatch-strip/SwatchArc.stories.module.css
apps/ui-lab/src/swatch-strip/SwatchArc.stories.tsx
apps/ui-lab/src/swatch-strip/SwatchArcView.tsx
apps/ui-lab/src/swatch-strip/swatchArcConfig.ts
apps/ui-lab/src/swatch-strip/useRingReading.ts
apps/ui-lab/src/tabs/TabsArc.stories.module.css
apps/ui-lab/src/tabs/TabsArc.stories.tsx
apps/ui-lab/src/tabs/TabsArcView.tsx
apps/ui-lab/src/toolbar-dock/ToolbarDock.stories.module.css
apps/ui-lab/src/toolbar-dock/ToolbarDock.stories.tsx

<!-- done: 9 findings, files read: 40 -->
