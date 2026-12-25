## The Devanagari comparison labels isolated shaping as one glyph per character
- where: apps/site/demos/TextShapingDemo.tsx:71 (TextShapingDemo)
- scenario: Select the default कि sample. The upper row shapes the vowel sign ि on its own, which lets HarfBuzz insert a dotted-circle base in addition to the mark. The count is the number of resulting glyphs, but the label promises one glyph per character. The comparison should identify this as shaping each character separately.
- evidence: read
- severity: low
- fix: apps/site/demos/TextShapingDemo.tsx
- size: line
- cause: isolated shaping conflated with direct glyph mapping
- confidence: likely

## Leaving the shaping demo leaves its font downloads running
- where: apps/site/demos/TextShapingDemo.tsx:45 (TextShapingDemo)
- scenario: Open the demo on a slow connection and switch to another demo while the font responses are pending. Cleanup suppresses state updates, but both fetches and their body reads can keep running after unmount. The component can cancel its own requests on cleanup.
- evidence: read
- severity: low
- fix: apps/site/demos/TextShapingDemo.tsx
- size: function
- cause: cleanup only guards state updates
- confidence: sure

## The shared-surface panes hide keyboard focus
- where: apps/site/demos/TiledSurfaceDemo.tsx:102 (Pane)
- scenario: Tab into the shared-surface demo and then tab from the left pane to the right pane. Both transparent input boxes take focus, but the ckd-tile-pane rule suppresses the outline and the demo supplies no replacement. Keyboard users should be able to see which pane has focus.
- evidence: read
- severity: medium
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: outline removed from the keyboard input surface
- confidence: sure

## The superscript hint attributes fallback values to the font
- where: apps/site/demos/TextScriptDemo.tsx:125 (TextScriptDemo)
- scenario: Open the demo before the default face has loaded. scriptMetricsFor returns the kit defaults when the face metrics are absent, but the hint already says those percentages were read from the font's OS/2 table. The hint should account for the defaults used before face metrics are available and when a face lacks them.
- evidence: read
- severity: low
- fix: apps/site/demos/TextScriptDemo.tsx
- size: line
- cause: unconditional attribution of preset source
- confidence: sure

## The shaping demo presents unloaded samples as zero-glyph results
- where: apps/site/demos/TextShapingDemo.tsx:56 (TextShapingDemo)
- scenario: Open the demo on a slow connection and select سلام before the shaper and fonts finish loading. Both rows display 0 and a blank canvas even though no shaping has run. A loading state should stand in for the glyph totals until there is a result.
- evidence: read
- severity: low
- fix: apps/site/demos/TextShapingDemo.tsx
- size: function
- cause: pending state rendered as an empty result
- confidence: sure

## Files read

apps/site/demos/TextScriptDemo.module.css
apps/site/demos/TextScriptDemo.tsx
apps/site/demos/TextShapingDemo.module.css
apps/site/demos/TextShapingDemo.tsx
apps/site/demos/ThemeDemo.module.css
apps/site/demos/ThemeDemo.tsx
apps/site/demos/TiledSurfaceDemo.tsx
<!-- done: 5 findings, files read: 7 -->
