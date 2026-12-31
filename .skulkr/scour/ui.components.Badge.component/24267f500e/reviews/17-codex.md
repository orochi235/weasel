## Remove-button baseline alignment uses the wrong axis in vertical writing
- where: packages/ui/src/components/Badge/Badge.module.css:303 (.remove)
- scenario: Render a removable pill in a Japanese paragraph with writing-mode: vertical-rl → the negative top margin consumes inline space and the bottom offset moves the button along the line. The button should reserve its inline width and use the block axis for baseline alignment, so it stays centered beside the label without overlapping it or widening the line.
- evidence: read
- severity: medium
- size: line
- cause: physical margin and offset used for block-axis alignment
- confidence: sure

## Powerline segments reverse order without mirroring their caps under CSS RTL
- where: packages/ui/src/components/Badge/Badge.module.css:402 (.powerline:dir(rtl))
- scenario: Set direction: rtl on the CSS wrapper of a Powerline containing a badge with a chevron end cap followed by another badge → flex places the next segment to the left, but :dir(rtl) follows HTML directionality and both outlines keep their left-to-right orientation. The chevron and the next segment's matching start should face each other, as they do with dir="rtl".
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx, packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: mirroring follows HTML directionality while layout follows computed direction
- confidence: sure

## Inherited padding leaves part of a removable badge's label hit area inert
- where: packages/ui/src/components/Badge/Badge.tsx:251 (Badge)
- scenario: In a container with padding: 24px, render a pill with padding="inherit", onClick, and onRemove → the real padding is 24px, but the label's hit extension references the default 6px horizontal and 1px vertical padding plus the border. Clicking the outer part of the leading padding misses the action even though it is inside the badge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useResolvedPadding.ts, packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: hit-area math uses custom properties even when padding falls back to a native declaration
- confidence: sure

## The label's padding longhand overrides the badge's own style shorthand
- where: packages/ui/src/components/Badge/Badge.tsx:245 (Badge)
- scenario: Render an unsplit badge with labelProps={{ style: { paddingLeft: 24 } }} and style={{ padding: 4 }} → the left padding remains 24px while the other sides are 4px. The badge's own style is documented to win and should set all four base padding sides to 4px.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: styles merge before shorthand expansion so a label longhand is applied last
- confidence: sure

## Fixed Badge stories get controls that their renders ignore
- where: packages/ui/src/components/Badge/Badge.stories.tsx:142 (BaselineRow)
- scenario: Open Baseline justification in Forge and select clone in the generated breakStyle control → all samples still use slice. The unused _args parameter turns on automatic prop controls, but fixed(...ALL) hides only a subset of them. EdgeCases, InlineWrapping, RemovableWrapping, and StatusPills have the same problem. These fixed samples should omit controls that cannot affect them.
- evidence: read
- severity: low
- size: line
- cause: unused render parameter opts fixed stories into prop control inference
- confidence: sure

## The padding control describes replacing shape padding even though shape insets still add to it
- where: packages/ui/src/components/Badge/Badge.stories.tsx:44 (meta)
- scenario: Select a ribbon in the Default story and enter 0px for Padding → the badge keeps the extra space reserved for the ribbon ends. The control says it replaces the shape's own padding and should explain that it replaces the size's base padding while preserving shape insets.
- evidence: read
- severity: low
- size: line
- cause: control help conflates base padding with shape insets
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 6 findings, files read: 4 -->
