## The separate-character row promises one glyph per character but runs full shaping
- where: apps/site/demos/TextShapingDemo.tsx:71 (TextShapingDemo)
- scenario: Select بيت. The upper row shapes each character separately, and the demo description itself notes that Noto can emit a letter body and dots as separate glyphs. The count sums all emitted glyphs, so the label should describe separate shaping rather than promise one glyph per character.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label conflates separate shaping with one-to-one glyph mapping
- confidence: sure

## Leaving the shaping demo leaves both font requests running
- where: apps/site/demos/TextShapingDemo.tsx:45 (TextShapingDemo)
- scenario: Open the demo on a slow connection and switch demos while its font requests are pending. Cleanup suppresses state updates but leaves both requests and response-body reads running. Unmount should cancel the requests started by that mount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup only clears the live flag
- confidence: sure

## Shaping labels drift away from their glyph rows when the canvas is resized
- where: apps/site/demos/TextShapingDemo.module.css:16 (.rows)
- scenario: Drag the canvas's bottom resize handle down. The two label groups redistribute over the taller flex row, but the glyph baselines stay at 1.1 and 2.7 em with a fixed 72-pixel scale. A large resize moves the upper label next to the lower word and the lower label into empty space. Labels should track the drawn rows.
- evidence: read
- severity: medium
- fix: apps/site/demos/TextShapingDemo.tsx
- size: function
- cause: labels use proportional flex spacing while glyphs use fixed coordinates
- confidence: sure

## The script demo credits fallback metrics to the font
- where: apps/site/demos/TextScriptDemo.tsx:123 (TextScriptDemo)
- scenario: Open the demo before the lazy Inter atlas loads. The hint reports 58.3% size and 33.3% rise as values read from the OS/2 table, although scriptMetricsFor returns the kit defaults until face metrics arrive. The hint should identify the fallback while showing it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional source attribution
- confidence: sure

## The theme specimen overflows a narrow phone viewport
- where: apps/site/demos/ThemeDemo.module.css:5 (.demo)
- scenario: Open the theme demo in a 375 CSS-pixel viewport. The fixed 440-pixel wrapper exceeds even the viewport before the page padding, and the control row has no wrapping. The specimen should fit the available width with controls wrapping as needed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional fixed width and nonwrapping controls
- confidence: sure

## Neither tiled input pane shows keyboard focus
- where: apps/site/demos/TiledSurfaceDemo.tsx:102 (Pane)
- scenario: Tab into the shared surface and then tab to its second pane. Both transparent divs are separate tab stops, but the site rule for ckd-tile-pane removes the outline and supplies no focus-visible indicator. The reader should be able to tell which pane has focus.
- evidence: read
- severity: medium
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: suppressed focus outline on transparent input targets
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
