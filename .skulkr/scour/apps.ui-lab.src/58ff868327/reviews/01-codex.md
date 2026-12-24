## The scroll-offset readout falls back to zero when no item fits
- where: apps/ui-lab/src/bar/useBarMeasure.ts:68 (offsetOf)
- scenario: Set the arc sweep to 10° with the default action list and scroll along the arc. The run is shorter than one action, so every item stays clipped and the readout reports zero even as the items move.
- evidence: read
- severity: medium
- size: function
- cause: offset inference requires a fully visible item
- confidence: sure

## Unlinking the sliders can restore a stale straight value
- where: apps/ui-lab/src/slider/SliderArcView.tsx:23 (useTwinThumbs)
- scenario: Unlink the twins, change the curved value, link them again, then unlink without dragging. The straight twin displays the shared value while linked and then jumps back to its old independent value. Unlinking should let the twins diverge from the values currently on screen.
- evidence: read
- severity: low
- size: function
- cause: linking synchronizes displayed values without synchronizing stored values
- confidence: sure

## The straight slider becomes shorter than the arc at wide sweeps
- where: apps/ui-lab/src/slider/SliderArc.stories.module.css:15 (.line)
- scenario: Set Box to 420, Start to 0°, End to 300° and Direction to cw. The arc is about 974 px long, but the straight twin is capped at the width of its containing section, which is sized by the much narrower curved box. The two tracks then have different lengths despite the story presenting them as equal-length comparisons.
- evidence: read
- severity: medium
- size: line
- cause: parent width cap on the explicit run width
- confidence: sure

## Changing knobs leaves old export code visible
- where: apps/ui-lab/src/button/ButtonLabView.tsx:62 (ButtonLabView)
- scenario: Export a height change for the segmented bar, then switch the target to Button. The displayed code still points at the segmented bar stylesheet with no indication that it describes an earlier preview. The visible export should update or clear when its tuning changes.
- evidence: read
- severity: low
- size: function
- cause: export snapshot survives changes to its input
- confidence: sure

## The top segmented bar restores a choice that was removed
- where: apps/ui-lab/src/segmented/SegmentsArcView.tsx:29 (SegmentsArcView)
- scenario: Select Rotate, reduce Top bar segments to one, then increase it to four. Move becomes selected while it is the only segment, but Rotate takes selection back when it reappears. The displayed fallback should persist until the user makes a new choice, as in the radio and tabs arc labs.
- evidence: read
- severity: low
- size: line
- cause: selection fallback changes presentation only
- confidence: sure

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

<!-- done: 5 findings, files read: 40 -->
