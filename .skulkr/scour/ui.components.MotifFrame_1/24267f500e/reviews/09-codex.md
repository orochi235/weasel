## Accent-derived tint changes color when a stance supplies an accent
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:228 (stance accent family)
- scenario: Place a frame tinted with the inherited accent inside a blue accent scope, then select a confirm stance whose theme accent is green. The stance rule resupplies the accent on the frame, so the tint resolves to green and the body inherits green. The accent-derived tint is supposed to keep the inherited blue accent. The data-tint-accent guard only applies to the later tint rule.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceCss.ts
- size: line
- cause: stance recoloring bypasses the accent-derived tint guard
- confidence: sure

## Frame stories drop the actions supplied through their story args
- where: packages/ui/src/components/MotifFrame/MotifFrame.stories.tsx:67 (Wall)
- scenario: Supply an actions button in the story args for StereoSides or PlaqueMix. Wall spreads args and then replaces actions with its own undefined value, so the button never appears. These stories should forward the supplied actions when Wall has no override.
- evidence: read
- severity: low
- size: line
- cause: undefined override after props spread
- confidence: sure

## Changing a panel's motif applies title typography to its action text
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:3 (.title)
- scenario: Set a PropertyPanel's motif to divider() and give it an action with a mixed-case label. Its action wrapper inherits the heading font, uppercase transformation and tracking from the entire title row. PropertyPanel promises that actions keep their own typography when placed beside the heading. Notch also sets title font properties on the whole legend, and plaque sets them on the whole head row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/notch.module.css, packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: line
- cause: title typography declared on the container shared with actions
- confidence: sure

## The plaque's disclosure lozenge blends into a dark plaque
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:26 (.content)
- scenario: Open a collapsible PropertyGroup with plaque() and a black tint. The plaque chooses white ink, but DisclosureMark fills its lozenge with the plaque's 18% Oklab white mix, which has about 1.12:1 contrast against black. The white sign remains visible while the lozenge nearly disappears. The other painted motifs explicitly set both the lozenge fill and sign against their ground.
- evidence: read
- severity: low
- size: line
- cause: disclosure fill falls through to the subtle accent mix
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/MotifFrame.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.tsx
packages/ui/src/components/MotifFrame/MotifFrame.tsx
packages/ui/src/components/MotifFrame/index.ts
packages/ui/src/components/MotifFrame/motifs/divider.module.css
packages/ui/src/components/MotifFrame/motifs/divider.tsx
packages/ui/src/components/MotifFrame/motifs/index.ts
packages/ui/src/components/MotifFrame/motifs/ink.module.css
packages/ui/src/components/MotifFrame/motifs/notch.module.css
packages/ui/src/components/MotifFrame/motifs/notch.tsx
packages/ui/src/components/MotifFrame/motifs/plaque.module.css
packages/ui/src/components/MotifFrame/motifs/plaque.tsx
packages/ui/src/components/MotifFrame/motifs/rule.module.css

<!-- done: 4 findings, files read: 14 -->
