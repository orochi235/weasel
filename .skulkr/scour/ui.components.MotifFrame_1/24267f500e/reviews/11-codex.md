## Plaque can draw white text on a nearly white painted background
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:5 (.plaque)
- scenario: Render a plaque at the default 100% mix with `tint={cssColorLiteral('rgba(0, 0, 0, 0.1)')}` over a white surface. Its painted fill is light gray, but the frame derives white ink from the black RGB channels and discards alpha. The title should remain legible against the composited fill.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/MotifFrame.module.css, packages/ui/src/components/MotifFrame/motifs/plaque.tsx
- size: design
- cause: contrast uses uncomposited tint
- confidence: sure

## Plaque drops PropertyPanel’s action width and alignment hooks
- where: packages/ui/src/components/MotifFrame/motifs/plaque.tsx:46 (plaque.render)
- scenario: Use `<DefaultMotif panel={plaque()}>` over a PropertyPanel with a Clear button under a theme that sets `--wzl-prop-panel-actions-basis: 100px` to align actions with the body. Plaque lays out the button as a bare flex item at its own width, while sheet and the rule, divider and notch motifs honor the reserved action width. The configured column should survive the motif change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: function
- cause: bare action slot bypasses action layout hooks
- confidence: sure

## A stance replaces the inherited accent used by an accent-relative tint
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:227 (:where(.frame[data-stance]))
- scenario: Under a blue accent scope, render a frame with `tint={{ ref: 'accent' }}` and a stance whose theme override sets a red stance accent. The stance rule still overwrites the accent family, so the tint and descendant controls resolve against red. The accent-relative tint path is documented to keep the inherited accent, and the tint should outrank the stance.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceCss.ts, packages/ui/scripts/stanceCss.test.ts
- size: line
- cause: stance recolor lacks the accent-relative tint guard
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
