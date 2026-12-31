## Moving a Stereo bar between a horizontal and vertical edge remounts its actions
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo.render)
- scenario: Put an uncontrolled input in actions, type into it, and change side from top to left on the same frame. The input loses its value and focus because the horizontal bar wraps it in a span and the vertical bar renders it directly. The bar's key preserves the bar but cannot preserve an action that changes parents.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.tsx, packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: function
- cause: conditional action wrapper
- confidence: sure

## Stereo leaves its physical edge stale when CSS changes the writing mode without a React render
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:84 (useWriting)
- scenario: Render a left Stereo bar inside a layout whose media query switches from horizontal-tb to vertical-rl. Resize through the breakpoint without updating any React props. The flex row now runs vertically while data-writing still describes the old mode, so the bar moves to the top or bottom instead of staying on the left.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.tsx, packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: design
- cause: writing mode sampled only on React commits
- confidence: sure

## Folded frames mistake plain-text notes for empty content
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:61 (collapsed box selector)
- scenario: Render a titled MotifFrame with note="Changes apply on restart", mirror the caller's fold state into attrs['data-collapsed'], and hide its body with a hidden div. Tab, titlebar and top/bottom stereo hide the note along with the body because the selector sees no unhidden element children. Side stereo strips the note's padding, and sheet and rule remove the heading gap even though the note remains visible. Wrapping the same note in a span makes all these selectors preserve the note's layout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.tsx, packages/ui/src/components/MotifFrame/motifs/titlebar.tsx, packages/ui/src/components/MotifFrame/motifs/stereo.tsx, packages/ui/src/components/MotifFrame/motifs/sheet.tsx, packages/ui/src/components/MotifFrame/motifs/rule.tsx
- size: function
- cause: element-only collapse selectors over unwrapped ReactNode notes
- confidence: sure

## An explicit auto action basis shifts a centered titlebar title off center
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:64 (centered strip style query)
- scenario: Apply --wzl-titlebar-align: center to a wide titlebar with a Close button, then explicitly set --wzl-prop-panel-actions-basis: auto on the same scope, using the documented default. The button still sizes to its content, but merely defining the property disables the equal side tracks. The title moves toward the opposite side by half the space taken by the button and its gap.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css
- size: line
- cause: style query treats auto as a fixed action basis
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
