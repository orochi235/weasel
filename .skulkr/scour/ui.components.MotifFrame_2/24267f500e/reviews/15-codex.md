## Stereo remounts heading actions when the bar moves between a side and the top or bottom
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo)
- scenario: A mounted inspector switches from `stereo({ side: 'top' })` to `stereo({ side: 'left' })` while an input in heading actions is focused. The keyed bar survives, but the actions change from children of a span to direct children of the bar. React remounts them, losing focus and any uncontrolled edits, even though moving the bar is meant to preserve caller controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: function
- cause: side-dependent actions wrapper
- confidence: sure

## Stereo keeps stale physical-edge layout when inherited writing mode changes through CSS
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:84 (useWriting)
- scenario: An inspector with a left stereo bar inherits horizontal writing on a wide viewport and vertical-rl from an ancestor's media query on a narrow viewport. Resizing changes the computed writing mode without a React commit, so the root keeps its horizontal flex-row rule and the bar moves to the top in LTR. It should stay on the physical left edge.
- evidence: read
- severity: medium
- size: design
- cause: computed writing mode sampled only on component commits
- confidence: sure

## Folded tab, titlebar and horizontal stereo frames hide plain-text notes
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:61 (collapsed box rule)
- scenario: A collapsible `MotifFrame` uses a title, `note="Changes apply on restart."`, and a body the caller hides while setting `data-collapsed`. Tab, titlebar and top/bottom stereo put the note directly in the body wrapper. The collapse selector sees only the hidden element because it cannot match text nodes, and hides the wrapper including the note. The note should remain visible under the heading.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.tsx, packages/ui/src/components/MotifFrame/motifs/titlebar.tsx, packages/ui/src/components/MotifFrame/motifs/stereo.tsx
- size: function
- cause: element-only collapse check with unwrapped notes
- confidence: sure

## A folded sheet drops the title gap above a visible plain-text note
- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:60 (collapsed heading rule)
- scenario: A sheet frame with a string note and a hidden body is marked collapsed. The heading loses its bottom margin because the note is a text sibling, which the selector cannot see. The sheet's collapse rule expressly keeps the gap when a note stays visible. An equivalent note wrapped in a span keeps the gap.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.tsx
- size: line
- cause: element-only sibling check with an unwrapped note
- confidence: sure

## A trailing disclosure shifts basis-sized header actions away from their body columns
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx:38 (titlebar)
- scenario: Use the lifted column headers from ControlMatrix in a collapsible panel with `twisty="folded"`, as accepted by ControlMatrix and forwarded to PropertyPanel. The trailing disclosure keeps an in-flow slot after the header actions even when quiet. With the actions basis set, titlebar and horizontal stereo match the strip's inline insets to the body and size the actions to the data columns, but the disclosure still takes space after the actions so their end falls short of those columns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css, packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: design
- cause: trailing disclosure participates in the column-aligned layout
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

<!-- done: 5 findings, files read: 13 -->
