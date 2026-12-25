## A bottom stereo bar puts its help text above the content it introduces
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:51 (stereo)
- scenario: Give a bottom stereo frame a title, a note, and settings rows. The column reversal puts the entire body above the title bar, and the note renders at the top of that body. The help text should appear under the heading as the note prop specifies.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: function
- cause: note placement assumes the bar precedes the body visually
- confidence: sure

## Horizontal stereo headers measure the actions column against a wider box than the rows
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:85 (.body)
- scenario: Use a top or bottom stereo motif on a titled ControlMatrix with percentage-based header actions. The actions wrapper measures its percentage against the bar, whose inline padding differs from the body's. Its start and end therefore miss the columns in the body, even though the actions wrapper reads the shared basis token.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: actions and grid have different width and inset references
- confidence: likely

## Stereo places its bar on the wrong physical edge in vertical writing modes
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:10 (.stereo side selectors)
- scenario: Render stereo({ side: 'top' }) in a vertical-rl settings surface. The column flex axis follows the horizontal block direction, placing the bar on the right instead of the top. A left bar likewise uses a row that runs vertically. The physical padding rules still reserve space on the named side.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: physical edge selection uses the inherited logical flex axes
- confidence: sure

## A tab drops the configured width of title-row actions
- where: packages/ui/src/components/MotifFrame/motifs/tab.tsx:33 (tab)
- scenario: Apply tab() as the panel DefaultMotif around a titled ControlMatrix. ControlMatrix supplies an actions basis to align its header cells with its rows. The tab renders the actions directly as content-sized items alongside the title and gives them no basis or shared body-width reference, so those headers no longer align.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.module.css
- size: design
- cause: actions bypass the shared sizing hook
- confidence: sure

## Centered titlebars shift the title when an inline control appears
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:64 (.mid)
- scenario: Set --wzl-titlebar-align to center and render a short title with an inline select on a wide strip. The equal side spacers center the grid containing both items, shifting the title toward the start by half the select's width plus half the gap. Toggling the select moves the title even when it could stay at strip center with both items visible.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: center alignment targets the combined title and inline tracks
- confidence: sure

## Centered titlebars size actions against only the end-side spacer
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:54 (.side)
- scenario: A titled ControlMatrix uses a titlebar panel motif under a theme with --wzl-titlebar-align set to center. The action wrapper's percentage basis is now measured inside the end-side flex container, so it receives a fraction of that side's width instead of a share of the frame body. The header cells no longer line up with the rows.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: center alignment changes the action basis containing block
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
