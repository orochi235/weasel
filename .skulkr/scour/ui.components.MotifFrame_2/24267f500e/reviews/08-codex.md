## Rule puts the end twisty before the heading actions
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:31 (rule)
- scenario: Give a frame a title, a remove action and a fold button with twistyAt="end". Rule puts the button in the center track before the trailing decorative rule and the remove action. The requested end position is after the actions, where sheet and the other row motifs put it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: end slot rendered inside the title track
- confidence: sure

## A collapsed panel retains an empty body in boxed motifs
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:51 (stereo)
- scenario: Render a collapsible PropertyPanel with stereo({ side: 'top' }) and close it. PropertyPanel hides its inner body and sets data-collapsed, but the motif's outer body still paints its padding, fill and extra transparent top border. Tab and titlebar also retain their own empty padded bodies when used on a collapsed PropertyPanel. The folded panel should occupy just its heading, as the sheet's collapsed treatment specifies.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css, packages/ui/src/components/MotifFrame/motifs/tab.module.css, packages/ui/src/components/MotifFrame/motifs/titlebar.module.css
- size: line
- cause: body chrome stays visible around the hidden caller content
- confidence: sure

## A centered titlebar shifts its title when it has an inline control
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:64 (centered .mid)
- scenario: Set --wzl-titlebar-align to center on a wide titlebar with the title “Audio” and an inline toggle. The equal side flex items center the grid containing both the label and the toggle. Adding the toggle moves the label's center toward the start by half the toggle width and grid gap, even with ample space to keep the title centered on the strip.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: centering box includes the trailing inline control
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

<!-- done: 3 findings, files read: 13 -->
