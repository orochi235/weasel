## The rule motif puts an end twisty before the actions
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:30 (rule)
- scenario: A frame with a title, a Remove action and twistyAt="end" places the fold control in the middle track, followed by the trailing rule and Remove. The heading row's end should hold the twisty, as it does for the sheet motif with the same props.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: end twisty is placed inside the title instead of at the end of the heading row
- confidence: sure

## The sheet keeps its heading-to-body gap when only the heading remains
- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:44 (.sheet[data-collapsed] > .head)
- scenario: Fold a PropertyGroup drawn with sheet(), with a title and no note. The margin below its head stays even after the body goes away, because PropertyGroup hides the body without setting data-collapsed on the frame.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyGroup.tsx
- size: line
- cause: folded state is not exposed on the frame root
- confidence: sure

## Stereo gives untitled side frames a different body layout from untitled top frames
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:109 (.stereo > .body)
- scenario: Render an untitled stereo frame with two inline links in its body. At side="top" they follow each other on one line. At side="left" they become separate flex items stacked vertically, even though there is no bar to center the body against.
- evidence: read
- severity: low
- size: line
- cause: side-bar centering does not check whether a bar is rendered
- confidence: sure

## Bottom stereo bars put keyboard focus below the body before its first control
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:37 (stereo)
- scenario: A bottom stereo bar holds a Help button and the body above it holds two form controls. Tab enters at Help, jumps up to the body, then moves out of the frame. The bar and body should follow their visible vertical order for keyboard traversal.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: function
- cause: column-reverse changes visual order while DOM order always starts with the bar
- confidence: sure

## Centered titlebars lose the panel action width hook
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:53 (centered titlebar style query)
- scenario: Set --wzl-prop-panel-actions-basis to 40% to align a PropertyPanel's heading control with its rows. In a start-aligned titlebar the actions flex item gets a share of the strip, but in a center-aligned titlebar it gets a share of the end-side wrapper instead. The same percentage then sizes the action area to a different width even when switching only title alignment.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: centering changes the containing flex box for the action basis
- confidence: sure

## Dimmed well titles also dim the controls beside them
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:53 (.title)
- scenario: A nested preferences object group uses --wzl-well-title-opacity: 0.55 and supplies an inline enable control. The opacity is applied to the entire heading including the live control and its focus indicator. The title hook should affect just the title text, so the enable control has the same appearance as when placed in the actions slot.
- evidence: read
- severity: medium
- size: line
- cause: title opacity is applied on the shared text-and-control ancestor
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
