## Plaque ignores the panel's action-column sizing and alignment
- where: packages/ui/src/components/MotifFrame/motifs/plaque.tsx:46 (plaque render)
- scenario: Switch a PropertyPanel with header actions and a configured action-column basis from sheet() to plaque(). The action lands at its intrinsic width using the heading row's center alignment, so it loses the column alignment it had with the property rows. Sheet, rule, divider and notch all consume the same panel action layout tokens.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: function
- cause: actions inserted directly into the heading flex row
- confidence: sure

## Tinted divider titles bypass the frame's resolved title color
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:9 (.title)
- scenario: Render a MotifFrame with tint={1} and emphasis="low", then switch between rule() and divider(). The rule title takes the muted color set by the frame's low emphasis, while the divider title takes the raw tint and loses its low emphasis. The divider's trailing rule can still use the tint independently of its title.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw tint takes precedence over the resolved title slot
- confidence: sure

## Plaque gives solid buttons ink for the plaque and leaves their raised surface in the outer theme
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:19 (.content)
- scenario: In a dark theme, give a plaque a pale tint such as #f0e0b0 and put a standard solid Button in its body. Plaque chooses black ink and sets the button's foreground through --wzl-fg. In the flat button treatment the button still paints the inherited dark --wzl-surface-raised, so its black label is difficult to read even though the plaque title is legible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: foreground rescoping leaves the raised control surface inherited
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
