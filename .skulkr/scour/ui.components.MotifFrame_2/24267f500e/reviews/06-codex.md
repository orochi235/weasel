## Stereo drops the action width hook on its default side
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:47 (stereo render)
- scenario: Wrap a titled ControlMatrix in DefaultMotif with panel={stereo()}. The matrix sends its column headings through PropertyPanel actions and sets --wzl-prop-panel-actions-basis. The default left bar renders the headers directly in its sideways row, so they cannot use the hook or line up over their body columns. The top and bottom branches consume the hook.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: design
- cause: side bars lack a layout for column-aligned actions
- confidence: sure

## The quiet twisty is displaced in a sideways stereo bar
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:65 (side bar writing modes)
- scenario: Use PropertyPanel with twisty="folded" and stereo({ side: 'right' }). Tab to the quiet twisty while the panel is open. The button uses inset-inline-end together with physical top and a physical Y translation. Both insets address the vertical axis in the sideways bar and the translation shifts the button up along that axis, away from the bar end it occupies when folded.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyPanel.css
- size: line
- cause: quiet twisty mixes logical and physical axes
- confidence: sure

## Tab drops the action width and alignment hooks
- where: packages/ui/src/components/MotifFrame/motifs/tab.tsx:33 (tab render)
- scenario: Give the titled ControlMatrix's PropertyPanel a tab() via DefaultMotif. The matrix's action headers size to their content inside the tab, ignoring the width and alignment hooks the matrix sets to keep its headers over its columns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.module.css
- size: design
- cause: actions are drawn inside the intrinsic-width label without consuming the hooks
- confidence: sure

## Centered titlebars size matrix headers against a side region
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:53 (centered strip layout)
- scenario: Give a titled ControlMatrix a titlebar() panel default in Platinum, which sets --wzl-titlebar-align to center. The matrix's percentage-based --wzl-prop-panel-actions-basis must resolve against the full panel content width. The center style query makes the end wrapper its own flex container, so the action basis references that wrapper and the column headings no longer align with the table.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: centered layout changes the reference size of the shared actions hook
- confidence: sure

## Well title opacity fades the live heading control
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:53 (title opacity)
- scenario: Render a labeled object panel in PanelCells with a setting promoted to its heading. ObjectLeaf passes that setting through inline and uses the labeled well fallback. PanelCells sets --wzl-well-title-opacity to 0.55, and the well applies it to the whole Heading containing the control, fading its text and focus indicator along with the title.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: title opacity applied to ancestor of the control
- confidence: sure

## Switching panel motifs overrides the panel's title weight
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:52 (label font weight)
- scenario: Set --wzl-panel-title-weight in a theme, then switch a PropertyPanel from sheet() to stereo() or titlebar() through DefaultMotif. Sheet uses the resolved panel weight. Stereo always uses bold and titlebar falls back to bold, so the panel title type changes despite the documented promise that a panel keeps its title type across motifs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css
- size: line
- cause: motif weight bypasses the resolved title slot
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

<!-- done: 6 findings, files read: 13 -->
