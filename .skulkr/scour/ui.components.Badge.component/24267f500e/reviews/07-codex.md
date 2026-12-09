## Inline removable badges put label hit areas on the wrong edges in RTL
- where: packages/ui/src/components/Badge/Badge.module.css:195 (inline .target and its tail)
- scenario: Render a clickable removable pill with dir="rtl" and padding="2px 24px" → the text starts at the right edge, but the label's leading hit extension is on the left and its trailing extension is on the right. Clicking the right-hand padding beside the start of the label misses the action. Both edges should remain clickable as they are in LTR.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical left and right used for direction-dependent hit extensions
- confidence: sure

## Variable-backed padding creates dead edges on removable pills
- where: packages/ui/src/components/Badge/Badge.module.css:192 (inline label hit area)
- scenario: Give a clickable removable pill padding="var(--chip-padding, 4px 24px)" → the root gets 24px of horizontal padding, but the label's hit extension uses the default 6px plus the border, so clicks near the rim do nothing. The label should cover the actual padded area.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx, packages/ui/src/components/Badge/paddingSides.ts
- size: design
- cause: root padding shorthand bypasses the custom properties used by the hit area
- confidence: sure

## Inline badges keep an enclosing link's underline
- where: packages/ui/src/components/Badge/Badge.module.css:23 (.badge text decoration)
- scenario: Put a pill or plain badge inside an underlined anchor in a paragraph → the anchor's underline continues under the badge label despite the stylesheet's explicit suppression contract. The inline badge's text should render without the underline.
- evidence: read
- severity: low
- fix:
- size: design
- cause: text-decoration none cannot cancel an ancestor's propagated decoration on an inline box
- confidence: sure

## A style override can desynchronize wrapped decoration and the label hit area
- where: packages/ui/src/components/Badge/Badge.tsx:191 (Badge)
- scenario: Set style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }} on a removable clickable pill and wrap it across two lines → the first fragment gets a closing border and padding, but the label gets the slice hit geometry and leaves that closing edge outside the click target. Hit geometry should use the same mode as the decoration.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: the root style can override breakStyle while data-break tracks only the prop
- confidence: sure

## A badge can retain its focus ring after replacing the focused element
- where: packages/ui/src/components/Badge/Badge.tsx:192 (Badge)
- scenario: Focus a clickable pill, then add onRemove to the same mounted Badge → the root button is replaced with a span and a new label target. Removing the focused button need not dispatch blur, so the surviving Badge state can keep the ring on the unfocused span until another label focus cycle. The ring should clear when the focused element goes away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus state is cleared only by blur on the previous element
- confidence: sure

## Gallery controls advertise edits that their custom renders ignore
- where: packages/ui/src/components/Badge/Badge.stories.tsx:80 (LookVariantMatrix), packages/ui/src/components/Badge/Badge.stories.tsx:117 (PeerTints), packages/ui/src/components/Badge/Badge.stories.tsx:255 (ComposeShowcase)
- scenario: Change the variant control in LookVariantMatrix or PeerTints, or edit the label in ComposeShowcase → Forge updates the args but the stories still render their fixed variants or labels. The controls should either apply to the examples or be hidden where the examples fix those values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom renders override or omit args while inheriting their controls
- confidence: sure

## Default grade masks the emphasis examples in ComposeShowcase
- where: packages/ui/src/components/Badge/Badge.stories.tsx:264 (ComposeShowcase)
- scenario: Open ComposeShowcase with its default args → URCHIN, STAMP, SCALLOPS, and WAVY inherit grade="danger". The grade takes precedence over their individually set high or low emphasis, so those badges all use the danger accent in place of the intended emphasis colors.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spreading the story's default grade into the emphasis samples
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx
<!-- done: 7 findings, files read: 4 -->
