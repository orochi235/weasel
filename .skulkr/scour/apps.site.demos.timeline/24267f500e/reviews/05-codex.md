## Leaving the shaping demo leaves both font requests running
- where: apps/site/demos/TextShapingDemo.tsx:45 (TextShapingDemo)
- scenario: Open the demo on a slow connection and navigate away during loading → both font requests and body reads continue after unmount. Revisiting starts a new pair of requests while the old reads can still be outstanding. Cleanup should cancel the font requests owned by the departing instance.
- evidence: read
- severity: low
- fix: apps/site/demos/TextShapingDemo.tsx
- size: function
- cause: cleanup guards state updates but does not abort fetches
- confidence: sure

## The shaping comparison labels independently shaped output as one glyph per character
- where: apps/site/demos/TextShapingDemo.tsx:71 (TextShapingDemo)
- scenario: Select कि → the upper line independently shapes the consonant and dependent vowel sign. HarfBuzz can draw the isolated sign with a dotted circle, so the count is the number of glyphs returned by separate shaping calls. The label should identify that operation instead of promising a one-to-one glyph mapping.
- evidence: read
- severity: low
- fix: apps/site/demos/TextShapingDemo.tsx
- size: line
- cause: label describes a mapping the shaping calls do not enforce
- confidence: likely

## A failed font download blanks samples using the other font
- where: apps/site/demos/TextShapingDemo.tsx:49 (TextShapingDemo)
- scenario: The Arabic subset fails to download while HarfBuzz and the Devanagari subset load → the initial Devanagari sample and both Devanagari selections show an empty canvas and zero counts. Only the samples that need the failed font should be unavailable.
- evidence: read
- severity: low
- fix: apps/site/demos/TextShapingDemo.tsx
- size: function
- cause: one aggregate promise gates readiness for both faces
- confidence: sure

## The baseline-shift demo attributes its fallback values to the font
- where: apps/site/demos/TextScriptDemo.tsx:123 (TextScriptDemo)
- scenario: Open the demo before font metrics become available → the hint labels the built-in 58.3% size and 33.3% rise as values read from the font's OS/2 table. The hint should identify them as defaults while the font metrics are unavailable.
- evidence: read
- severity: low
- fix: apps/site/demos/TextScriptDemo.tsx
- size: function
- cause: unconditional description of preset provenance
- confidence: sure

## The initial canvas clips the live run at the lower slider extreme
- where: apps/site/demos/TextScriptDemo.tsx:78 (TextScriptDemo)
- scenario: Set font scale to 150% and baseline shift to -80% at the initial stage size → the 51 px run contributes to the line's unshifted ascent at y=252, then its baseline is lowered another 27.2 px. The lowered glyphs extend through the 320 px bottom edge. The initial stage should fit the demo's slider range.
- evidence: read
- severity: medium
- fix: apps/site/demos/TextScriptDemo.tsx
- size: line
- cause: fixed live-row placement and canvas height leave too little descent room
- confidence: likely

## Light custom accents make the Confirm label hard to read
- where: apps/site/demos/ThemeDemo.tsx:53 (ThemeDemo)
- scenario: Pick white as the accent → Confirm paints its body from the white accent while keeping the built-in near-white foreground. The demo should pair an editable background with a foreground that stays readable for the selected color.
- evidence: read
- severity: medium
- fix: apps/site/demos/ThemeDemo.tsx
- size: function
- cause: accent background pins retain the built-in foreground for the original ramp
- confidence: sure

## Files read

apps/site/demos/TextScriptDemo.module.css
apps/site/demos/TextScriptDemo.tsx
apps/site/demos/TextShapingDemo.module.css
apps/site/demos/TextShapingDemo.tsx
apps/site/demos/ThemeDemo.module.css
apps/site/demos/ThemeDemo.tsx
apps/site/demos/TiledSurfaceDemo.tsx

<!-- done: 6 findings, files read: 7 -->
