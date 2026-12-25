## A zero blur radius still traps fixed descendants inside a sheet
- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:10 (.sheet)
- scenario: A PropertyPanel sets the dimension hook --wzl-panel-blur to 0px to turn off blur and renders an in-place fixed overlay. The computed filter is blur(0px), so the sheet still establishes the overlay's containing block. A zero-blur sheet should leave the overlay viewport-relative.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceSurfaces.ts
- size: design
- cause: identity filter still establishes a containing block
- confidence: sure

## Stereo can put a physical left bar on the right in CSS-directed RTL
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:19 (.stereo[data-side='left']:dir(rtl))
- scenario: A host applies direction: rtl in its stylesheet and renders stereo({ side: 'left' }). The flex row runs right to left, but :dir(rtl) follows document directionality and does not match based on that CSS declaration. The bar appears on the right and its extra body inset stays on the left. The physical side should stay left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction selector and flex use different direction sources
- confidence: sure

## An overflowing stereo body can hide its first controls
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:112 (side stereo body rule)
- scenario: Put a side stereo frame in a short fixed-height scrollable inspector and give it a stack of fixed-height controls taller than the available body. The body stretches to the frame height and center justification distributes the extra content above and below it. With enough overflow the first controls extend past the scroll origin. The stack should start at the top when it cannot fit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unsafe center alignment of overflowing body content
- confidence: likely

## Long titles drift off center before they ellipsize
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:54 (.side)
- scenario: A platinum-themed strip has 300px of content width, a title about 160px wide, and a 100px action at the end. The middle keeps the full 160px and the end wrapper clamps at 100px, so most of the remaining width comes out of the start side. The title drifts toward the start even though shortening the label could keep it centered with both controls clear.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flex line protects full title width before equal side widths
- confidence: likely

## Titlebar action alignment resolves against itself in the centered layout
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:54 (.side)
- scenario: A PropertyPanel with a titlebar motif supplies actions and sets --wzl-prop-panel-actions-basis to 60% to reserve a share of the heading width. With start alignment the side wrapper is display: contents and the percentage resolves against the strip. Centering creates a flex wrapper around the action, so the same percentage resolves against just that wrapper. The actions lose the space the hook reserves when only title alignment changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: center alignment changes the percentage basis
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
