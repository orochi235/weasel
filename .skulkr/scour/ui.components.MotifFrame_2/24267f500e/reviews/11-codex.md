## Well title opacity also dims the inline control
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:53 (.title)
- scenario: Set `--wzl-well-title-opacity: .5` on a well titled “Grid” with a checkbox in `inline`. The browser composites the entire heading at half opacity, including the checkbox and its focus indicator. The title opacity should apply only to the title text.
- evidence: read
- severity: low
- size: line
- cause: opacity on shared heading wrapper
- confidence: sure

## Rule puts an end twisty before the heading actions
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:31 (rule)
- scenario: Give a rule frame a title, a remove action, and `twistyAt="end"` with a disclosure button. The disclosure appears in the middle track and the remove action follows it visually and in tab order. The end twisty should follow the actions, as it does in the sheet and well rows.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: twisty placement uses the middle track instead of the full heading row
- confidence: sure

## Stereo's physical side changes in vertical writing modes
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:9 (.stereo)
- scenario: In a `writing-mode: vertical-rl` inspector, use `stereo({ side: 'left' })`. Its flex row follows the vertical inline axis, placing the bar above the body in LTR instead of on the physical left. The other sides also use flow-relative flex axes despite the physical border allowances further down the stylesheet.
- evidence: read
- severity: low
- size: function
- cause: physical sides implemented with flow-relative flex directions
- confidence: sure

## A ruled well puts its separator beside the heading's inline end in vertical text
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:29 (.head[data-ruled])
- scenario: Render `well({ ruled: true })` in a `writing-mode: vertical-rl` settings form. The flex column places the body to the left of the heading, but the physical bottom border and padding land at the bottom of the heading. The rule and its padding should separate the heading from the body along the block axis.
- evidence: read
- severity: low
- size: line
- cause: physical border and padding in a logical column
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
