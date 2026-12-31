## Moving a stereo bar between top and left resets its actions
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo)
- scenario: A mounted MotifFrame with an uncontrolled input in actions changes from stereo({ side: 'top' }) to stereo({ side: 'left' }). The keyed bar survives, but its actions change from children of a span to direct children of the bar. React remounts the input, clearing typed text and focus, even though changing sides is intended to preserve the controls.
- evidence: read
- severity: medium
- size: function
- cause: side-dependent action wrapper
- confidence: sure

## A CSS-only writing-mode change leaves stereo on the wrong physical edge
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:84 (useWriting)
- scenario: An inspector sets writing-mode to vertical-rl through a media query on its parent. Resize the viewport across the breakpoint with a mounted left stereo frame. The CSS changes without a React commit, so the frame still uses its horizontal flex mapping and the left bar moves to a top or bottom edge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: design
- cause: inherited layout mode sampled only after React commits
- confidence: sure

## Side stereo bars drop the panel action width used by matrix headers
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo)
- scenario: Put a titled labkit ControlMatrix under DefaultMotif with panel={stereo({ side: 'left' })}. ControlMatrix lifts its column headers out of the visible table header into the panel actions. The side bar lays those headers out along its vertical reading axis and skips the actions width hook, so the headers no longer identify the columns beneath them.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx, packages/ui/src/components/MotifFrame/types.ts
- size: design
- cause: lifted column headers assume the motif puts actions on the body's inline axis
- confidence: sure

## A collapsible matrix's trailing twisty shifts its column headings sideways
- where: packages/ui/src/components/MotifFrame/motifs/sheet.tsx:34 (sheet)
- scenario: Render a titled ControlMatrix with collapsible and twisty="folded" using the default sheet. While expanded, MatrixFrame passes column headers as actions at 70% of the body width by default. The quiet twisty reserves a slot and a gap after those actions, moving the headings toward the start of the row while the table columns still run to the body's end.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: design
- cause: trailing disclosure consumes space after a body-aligned action track
- confidence: sure

## The tab motif drops the width hook for lifted matrix headers
- where: packages/ui/src/components/MotifFrame/motifs/tab.tsx:33 (tab)
- scenario: A titled ControlMatrix under DefaultMotif with panel={tab()} lifts its headers into the actions slot. The slot is rendered directly into the content-sized tab without the panel basis wrapper, so the header group divides its own width into columns while the table divides 70% of the body width by default. At ordinary sidebar widths the headers can sit over the wrong cells.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.module.css, packages/labkit/src/controls/ControlMatrix.tsx
- size: design
- cause: content-sized tab has no body-aligned actions track
- confidence: sure

## A rule header's start twisty follows its leading control
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:40 (rule)
- scenario: A MotifFrame with a drag-handle button in leading and a disclosure button at twistyAt="start" draws and tabs through the drag handle first under rule(). The start twisty sits in the middle track after the handle, although its position is specified as the start of the heading, where sheet and well put it with the same props.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: start twisty is nested inside the title's grid instead of at the start of the heading row
- confidence: sure

## A well's title-label recipe also changes the inline control's text
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:64 (wide and wider label selectors)
- scenario: Render a well({ label: 'wide' }) with a title and an inline text link reading "Edit preset". The uppercase transformation and letter spacing go on their shared heading and inherit into the link. The option is documented as a title recipe, so the inline control should keep its own typography.
- evidence: read
- severity: low
- size: line
- cause: inherited typography is set on the whole heading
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
<!-- done: 7 findings, files read: 13 -->
