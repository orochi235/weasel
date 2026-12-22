## Accent-derived tint changes color when the frame also supplies a stance accent
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:227 (stance accent scope)
- scenario: Put a rule frame with `stance="debug"` and an accent-reference tint inside a blue-accent container under a theme with a green debug accent. The tint marker suppresses the tint recolor rule, but the stance recolor rule still sets the frame's own accent to green. The tint's CSS variable then reads green on the frame itself, although the accent-reference path in `useAppearance` promises to keep the inherited accent.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/gen-stances.ts
- size: line
- cause: stance recoloring ignores the accent-reference tint marker
- confidence: sure

## Plaque chooses title ink from the uncomposited tint
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:21 (edge ink calculation)
- scenario: Give a plaque a translucent black tint such as `#00000033` at the default mix and put it on a white panel. The visible fill is light gray, but the ink calculation uses the tint's black RGB coordinates and forces full opacity on the resulting white ink. The white title has low contrast against the visible fill, despite plaque promising ink based on the fill.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: design
- cause: contrast is determined before alpha compositing against the surface
- confidence: sure

## Plaque drops the panel title-row actions width
- where: packages/ui/src/components/MotifFrame/motifs/plaque.tsx:46 (plaque render)
- scenario: Place a titled labkit ControlMatrix under `<DefaultMotif panel={plaque()}>`. ControlMatrix moves the column headers to the panel's actions slot and sets `--wzl-prop-panel-actions-basis` so the headers occupy the same share as the value columns. Plaque inserts the header grid as a plain flex child and never reads the width and alignment hooks. The headers no longer line up over their columns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: function
- cause: actions bypass the panel sizing wrapper
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/MotifFrame.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.tsx
packages/ui/src/components/MotifFrame/MotifFrame.tsx
packages/ui/src/components/MotifFrame/index.ts
packages/ui/src/components/MotifFrame/motifs/divider.module.css
packages/ui/src/components/MotifFrame/motifs/divider.tsx
packages/ui/src/components/MotifFrame/motifs/index.ts
packages/ui/src/components/MotifFrame/motifs/ink.module.css
packages/ui/src/components/MotifFrame/motifs/notch.module.css
packages/ui/src/components/MotifFrame/motifs/notch.tsx
packages/ui/src/components/MotifFrame/motifs/plaque.module.css
packages/ui/src/components/MotifFrame/motifs/plaque.tsx
packages/ui/src/components/MotifFrame/motifs/rule.module.css

<!-- done: 3 findings, files read: 14 -->
