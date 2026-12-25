## Stereo drops the configured actions width on its default side
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:47 (stereo)
- scenario: Switch a frame with a column-header action and an inherited `--wzl-prop-panel-actions-basis` from top stereo to the default left stereo. The wrapper that reads the width disappears, so the action is sized as raw content. The axis-specific width should either have a defined mapping or be explicitly documented as unavailable on vertical bars.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: design
- cause: action sizing applied only to horizontal bars
- confidence: sure

## Centered titlebar titles shift when an inline control is added
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:53 (centered titlebar layout)
- scenario: Set `--wzl-titlebar-align: center` on a 400px panel titled “Display” and add a 100px inline mode selector. The two sides divide the spare width around the whole middle grid, including the selector. The title shifts by roughly half the selector and gap even though there is room to center the title itself on the strip.
- evidence: read
- severity: low
- size: design
- cause: side tracks balance around the label and inline control together
- confidence: sure

## Well's title opacity also dims live heading controls
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:53 (well title)
- scenario: Open a titled PanelCells object section with an inline control. PanelCells sets `--wzl-well-title-opacity: 0.55`; the well applies that opacity to the heading containing both the title and the control, so the live control and its focus indicator fade along with the title. The opacity should apply to the title text.
- evidence: read
- severity: medium
- size: line
- cause: title opacity applied to the shared heading container
- confidence: sure

## Moving a focused disclosure to the other end remounts it
- where: packages/ui/src/components/MotifFrame/root.ts:17 (twistySides)
- scenario: While keyboard focus is on a collapsed PropertyPanel's disclosure, change its twisty display policy between always shown and `'folded'` while the panel stays collapsed. PropertyPanel changes `twistyAt` while retaining a disclosure. The helper moves the node between different React child slots, such as in sheet, so the focused button unmounts and the replacement loses focus. Moving a visible control should preserve its identity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.tsx, packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: design
- cause: placement implemented by switching React child slots
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/motifs/rule.tsx
packages/ui/src/components/MotifFrame/motifs/sheet.module.css
packages/ui/src/components/MotifFrame/motifs/sheet.tsx
packages/ui/src/components/MotifFrame/motifs/stereo.module.css
packages/ui/src/components/MotifFrame/motifs/stereo.tsx
packages/ui/src/components/MotifFrame/motifs/tab.module.css
packages/ui/src/components/MotifFrame/motifs/tab.tsx
packages/ui/src/components/MotifFrame/motifs/titlebar.module.css
packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
packages/ui/src/components/MotifFrame/motifs/well.module.css
packages/ui/src/components/MotifFrame/motifs/well.tsx
packages/ui/src/components/MotifFrame/root.ts
packages/ui/src/components/MotifFrame/types.ts

<!-- done: 4 findings, files read: 13 -->
