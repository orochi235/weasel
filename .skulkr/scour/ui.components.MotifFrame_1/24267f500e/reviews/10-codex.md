## Inked motifs drop emphasis inherited from non-frame containers
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:96 (MotifFrame)
- scenario: Put a titlebar MotifFrame with a ghost button in its actions inside a SidebarPanel with emphasis="low". The sidebar sets the inherited emphasis token, but the frame only looks for emphasis in its own React context. The titlebar clears the inherited token and never reapplies low emphasis against the bar's ink, so the button uses the full-strength foreground.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx, packages/ui/src/components/MotifFrame/root.ts
- size: design
- cause: emphasis context tracks only MotifFrame ancestors
- confidence: sure

## The plaque motif drops the title-row actions sizing and alignment hooks
- where: packages/ui/src/components/MotifFrame/motifs/plaque.tsx:46 (plaque render)
- scenario: Set plaque() as the panel motif with DefaultMotif around a titled ControlMatrix. ControlMatrix supplies the column headings as PropertyPanel actions and sets --wzl-prop-panel-actions-basis to match the data columns. Plaque renders the headings as a bare flex child, so the specified basis is ignored and the headings can drift away from their columns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: function
- cause: missing actions wrapper with panel sizing hooks
- confidence: sure

## A valid gray titlebar foreground can make the fold sign disappear
- where: packages/ui/src/components/MotifFrame/motifs/ink.module.css:13 (.inked)
- scenario: A theme uses a white titlebar surface and sets its documented --wzl-titlebar-fg hook to oklch(0.5 0 0). The title and fold lozenge are both legible against white, but the sign is drawn in the same gray as the lozenge because 1 - 0.5 is 0.5. Both fold states lose the visible sign.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inverted lightness does not ensure contrast
- confidence: sure

## A filled inner frame can put plaque's white field text on a light input surface
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:33 (.frame motif input surface)
- scenario: In a light theme, put a default rule PropertyGroup with an inline text field inside a dark plaque. Plaque supplies white foreground and a dark input surface, but the rule resets the input to the light theme surface while inheriting the white foreground. The input text loses contrast although the surrounding frame still reads.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: design
- cause: motif resets the input surface outside the local palette
- confidence: likely

## A translucent dark plaque chooses white text on a light composite
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:5 (.plaque)
- scenario: Draw a plaque with its default mix and a tint of rgb(0 0 0 / 10%) on a white background. The background composites to light gray, but the ink calculation uses the tint's uncomposited black luminance and forces its output alpha to 1. The plaque gets white text on light gray instead of dark text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/MotifFrame.module.css
- size: design
- cause: contrast ignores the fill's alpha and backdrop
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

<!-- done: 5 findings, files read: 14 -->
