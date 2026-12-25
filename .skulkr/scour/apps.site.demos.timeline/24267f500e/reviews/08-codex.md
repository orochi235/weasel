## The shaping comparison labels isolated glyphs as one glyph per character
- where: apps/site/demos/TextShapingDemo.tsx:71 (TextShapingDemo)
- scenario: Select بيت and compare the counts. The upper line shapes each character independently and counts every glyph returned, including the separate bodies and dots the subset can produce. The label promises one glyph per character while the count measures isolated shaping. Label the row by the operation it performs so the count and the comparison agree.
- evidence: read
- severity: low
- size: line
- cause: character count confused with glyph count
- confidence: sure

## One unavailable font prevents samples in the other script from rendering
- where: apps/site/demos/TextShapingDemo.tsx:49 (TextShapingDemo)
- scenario: If the Arabic font request fails while HarfBuzz and the Devanagari font load, the initial कि sample and the other Devanagari sample both stay blank. Each sample requires only its own face, so the available samples should still render.
- evidence: read
- severity: low
- size: function
- cause: both independent faces share one all-or-nothing load result
- confidence: sure

## Leaving the shaping demo leaves its font downloads running
- where: apps/site/demos/TextShapingDemo.tsx:45 (TextShapingDemo)
- scenario: Open the demo on a slow connection and immediately navigate to another demo. The cleanup suppresses state updates, but both fetches and any pending body reads continue. Remounting while they are pending starts another pair of fetches. Cleanup should cancel requests owned by the departed mount.
- evidence: read
- severity: low
- size: function
- cause: mount-local downloads have no abort signal
- confidence: sure

## The script demo can clip its live sample at the slider extremes
- where: apps/site/demos/TextScriptDemo.tsx:78 (TextScriptDemo)
- scenario: Set Font scale to 150% and Baseline shift to −80% at the initial 320px stage height. The live line starts at y=252, its shared baseline clears the 51px run's ascent, and the run then drops another 27.2px. The lower portion of the shifted word can fall below the canvas edge. The initial stage should accommodate the full range offered by both controls.
- evidence: read
- severity: medium
- size: line
- cause: fixed bottom clearance ignores combined scale and downward shift
- confidence: likely

## The shared-surface panes have invisible keyboard focus
- where: apps/site/demos/TiledSurfaceDemo.tsx:102 (Pane)
- scenario: Tab through the shared-surface demo. Both transparent pane inputs take focus, but their class suppresses the default outline and supplies no replacement, so a keyboard user cannot see which pane has focus.
- evidence: read
- severity: medium
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: focus outline suppressed on the detached input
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
