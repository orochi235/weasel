## The bar reports zero scroll when every visible item is clipped
- where: apps/ui-lab/src/bar/useBarMeasure.ts:68 (offsetOf)
- scenario: Set the sweep to 10 degrees with actions present, then wheel along the overflowing bar. The run can be narrower than a single button, so no item is wholly visible and the readout stays at 0 px after scrolling.
- evidence: read
- severity: medium
- size: function
- cause: scroll inference requires an unclipped item
- confidence: sure

## Unlinking untouched slider twins restores the old straight value
- where: apps/ui-lab/src/slider/SliderArcView.tsx:22 (useTwinThumbs)
- scenario: Unlink the twins, move only the curved thumb, relink, then unlink again without touching either thumb while linked. The straight slider jumps back to its pre-link value even though both sliders displayed the curved value immediately before unlinking.
- evidence: read
- severity: medium
- size: function
- cause: linking aliases the rendered value without synchronizing stored state
- confidence: sure

## The straight slider is capped below the arc length it is meant to match
- where: apps/ui-lab/src/slider/SliderArc.stories.module.css:15 (.line)
- scenario: Load the default arc, which spans 240 degrees at a radius of 116 px, for roughly 486 px of run. The min-content main column is sized around the 280 px curved box and its margins, and the straight slider's max-width caps it to the section width. The two sliders therefore compare different track lengths even on a wide viewport.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/slider/SliderArcView.tsx
- size: function
- cause: straight twin width capped by the curved stage
- confidence: likely

## Intentional differences between unlinked twins are flagged as mismatches
- where: apps/ui-lab/src/slider/SliderArcView.tsx:84 (SliderArcView)
- scenario: Load Add and remove and move or remove a thumb from just one twin. The story explicitly unlinks their state, yet the same-values readout uses the mismatch styling reserved for values that disagree with what they should be.
- evidence: read
- severity: low
- size: line
- cause: agreement verdict ignores link mode
- confidence: sure

## Changing the neutral or ghost button's Accent knob has no effect on its preview
- where: apps/ui-lab/src/button/ButtonLab.stories.tsx:20 (Lab)
- scenario: Choose Button and Ghost or Solid, then change Accent. The control remains enabled, but the preview only sets the accent custom property, which these appearances do not use to paint their body or text.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/button/buttonLabConfig.ts
- size: line
- cause: accent omitted from variant-specific knob availability
- confidence: sure

## Exporting a confirm glass adjustment also changes neutral buttons
- where: apps/ui-lab/src/button/buttonLabExport.ts:43 (buttonDeltas)
- scenario: In the confirm preview, increase Blur and export. The generated declaration replaces the shared variable on .button, so neutral solid buttons also pick up the change even though the lab preview and its knob filtering target the selected look.
- evidence: read
- severity: low
- size: function
- cause: variant-specific preview exports to a shared selector
- confidence: sure

## Exported font weight discards the theme's medium weight
- where: apps/ui-lab/src/button/buttonLabExport.ts:10 (SHIPS_AS)
- scenario: Tune the button weight to 600 and apply the export in an app whose theme sets the medium-weight token but leaves the button-specific hook unset. The generated CSS and metrics both replace the medium token fallback with 600, so the theme loses control of a value it previously supplied.
- evidence: read
- severity: low
- size: function
- cause: numeric fallback replaces the theme token chain
- confidence: sure

## The segmented height export leaves curved and grid row sizing at the old height
- where: apps/ui-lab/src/button/buttonLabExport.ts:16 (SEGMENTED_SHIPS_AS)
- scenario: Set the segmented button height to 40 and apply the generated CSS. The preview passes height as the component's height prop, setting --tb-h. The export changes only the root height fallback, while the grid row and curved segment min-height rules still fall back to --wzl-control-h.
- evidence: read
- severity: medium
- size: line
- cause: export updates a single consumer of the height default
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

<!-- done: 8 findings, files read: 40 -->
