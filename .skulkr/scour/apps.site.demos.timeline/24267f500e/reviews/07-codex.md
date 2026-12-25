## The isolated shaping row incorrectly promises one glyph per character
- where: apps/site/demos/TextShapingDemo.tsx:71 (TextShapingDemo)
- scenario: Select the Arabic sample بيت. The top row shapes each character independently, and Noto can emit separate glyphs for a letter body and its dots. The displayed count includes all those glyphs while its label says there is exactly one per character. The label should describe independent shaping.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: conflating shaping input units with glyph output units
- confidence: sure

## The transparent pane tab stops have no visible focus indicator
- where: apps/site/demos/TiledSurfaceDemo.tsx:100 (Pane)
- scenario: Tab into the demo. Each transparent overlay takes focus through tabIndex=0, but its ckd-tile-pane class suppresses the browser outline and the demo supplies no focus-visible replacement. Keyboard users cannot see which pane received focus.
- evidence: read
- severity: medium
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: focus outline suppressed on the external input elements
- confidence: sure

## A single font download failure blanks both scripts
- where: apps/site/demos/TextShapingDemo.tsx:49 (TextShapingDemo)
- scenario: The shaper and Devanagari asset load, but the Arabic asset returns an HTTP error. The shared Promise.all rejects before setLoaded, so even the initial Devanagari sample shows blank rows with zero glyphs. Each sample should render when its own face and the shaper are available.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: all-or-nothing loading of independent faces
- confidence: sure

## Touch panning can cancel rectangle drags on the shared surface
- where: apps/site/demos/TiledSurfaceDemo.tsx:100 (Pane)
- scenario: On a touch device, drag a rectangle vertically while the demo is inside the site's scrollable panel. The transparent input div has the browser's automatic touch action, so the browser can take over the gesture to scroll and cancel the pointer stream. The normal canvas sets touch-action to none on its own input element. The demo needs to apply it to the external pane inputs.
- evidence: read
- severity: medium
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: external input overlay omits touch-action
- confidence: sure

## Choosing white makes the checked checkbox mark nearly invisible
- where: apps/site/demos/ThemeDemo.tsx:54 (ThemeDemo)
- scenario: Pick white with the Accent field while the specimen checkbox is checked. The pin makes accent-strong white, which the checkbox uses for its checked fill, while the checkmark still uses the default near-white fg-on-accent. The mark should remain distinguishable from the fill across colors the picker offers.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: customizable accent fill paired with a fixed on-accent foreground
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
