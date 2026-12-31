## Changing a stereo bar between side and top or bottom remounts its actions
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo)
- scenario: Render a stereo frame with an uncontrolled input in actions, type into it, and change side from left to top. The action gains a span parent and React replaces the input, losing its value and focus. The keyed bar is intended to preserve the caller's controls during side changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: function
- cause: action wrapper changes with side
- confidence: sure

## Stereo's physical edge goes stale when CSS changes the writing mode
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:87 (useWriting)
- scenario: Put a top stereo frame in a responsive container whose stylesheet switches to vertical-rl at a media-query breakpoint. Resize across the breakpoint without rerendering React. The frame keeps its horizontal flex-axis mapping and the bar moves to the right. It should stay on top as it does when first mounted in vertical-rl.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: writing mode sampled only on React commits
- confidence: sure

## Folding a frame can hide its plain-text help note
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:61 (collapsed box)
- scenario: Use a MotifFrame with note="Paints the inside", a twisty, and children in a hidden element while attrs sets data-collapsed. The box has a text node and a hidden element, so :has(> :not([hidden])) misses the note and the box disappears. Titlebar and top or bottom stereo do the same. Sheet and rule keep the text but remove the gap above it for the same reason. The note should remain visible with its spacing, as it does when supplied in an element.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.tsx, packages/ui/src/components/MotifFrame/motifs/titlebar.tsx, packages/ui/src/components/MotifFrame/motifs/stereo.tsx, packages/ui/src/components/MotifFrame/motifs/sheet.tsx, packages/ui/src/components/MotifFrame/motifs/rule.tsx
- size: line
- cause: collapse selectors only detect element children or siblings
- confidence: sure

## Sheet blur extends beyond a panel with its border disabled
- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:20 (sheet blur layer)
- scenario: A glass theme sets --wzl-panel-blur: 3px and --wzl-panel-border-style: none while retaining the theme's border width. The actual border has zero width, but the negative inset uses the width token and blurs a band outside the sheet. The blur layer should stop at the sheet's actual border edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: blur inset uses specified width instead of used border width
- confidence: sure

## A sheet traps its fixed descendants below overlapping sibling chrome
- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:11 (sheet)
- scenario: Put a viewport-fixed overlay with z-index: 100 inside a plain sheet and overlap it with a sibling toolbar at z-index: 1. The overlay is positioned against the viewport but the sheet's isolation makes it paint under the toolbar, which can intercept clicks in the overlap. The same overlay can layer above the toolbar when the panel uses a non-isolating motif.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unconditional root stacking context for the blur layer
- confidence: sure

## A well's title label styling changes the inline control's caption
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:64 (well label rules)
- scenario: Render well({ label: 'wide' }) with an inline link captioned "Edit profile". Its caption inherits the heading's uppercase transform and tracking, even though the label option is documented to style the title. The same happens with 'wider'.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label recipe targets the shared heading instead of the title text
- confidence: sure

## A trailing fold control displaces ControlMatrix column headers
- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:69 (sheet actions)
- scenario: Open a titled, collapsible ControlMatrix with twisty="folded". PropertyPanel places the quiet fold control after the actions, and beside actions the control takes space even while transparent. The sheet gives the headers their percentage width but ends them before the fold control and its gap, shifting them left of their table cells in LTR. Top and bottom stereo and titlebar have the same layout conflict. The headers should align with their cells while the fold control is reachable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css, packages/ui/src/components/MotifFrame/motifs/titlebar.module.css, packages/ui/src/components/Properties/PropertyPanel.css
- size: design
- cause: trailing fold control shares the row with column-aligned actions
- confidence: likely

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

<!-- done: 7 findings, files read: 13 -->
