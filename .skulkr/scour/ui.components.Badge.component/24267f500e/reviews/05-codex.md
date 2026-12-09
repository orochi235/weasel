## Changing a focused badge between removable and non-removable leaves its focus ring on
- where: packages/ui/src/components/Badge/Badge.tsx:156 (Badge)
- scenario: Focus a clickable badge, then add onRemove in a rerender on a browser that omits blur when a focused DOM node is removed. BadgeRoot replaces the button with a span holding a new label and remove button, but the preserved Badge state keeps drawing a ring even though neither new control has focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus state survives replacement of its DOM target
- confidence: sure

## A nested removable pill gets a rectangular click overlay from an outer composed badge
- where: packages/ui/src/components/Badge/Badge.module.css:176 (composed target selector)
- scenario: Put a clickable removable pill inside a noninteractive square badge. The outer badge's descendant selector gives the inner pill label an absolutely positioned inset-zero pseudo-element. The pill's tail rule supplies content and padding to that same pseudo-element without resetting its positioning, so the nested label no longer has its normal in-flow tail and its hit area follows an absolute rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: target styles reach across nested badge roots
- confidence: sure

## Removable inline badges stretch the click target toward the wrong edges in RTL
- where: packages/ui/src/components/Badge/Badge.module.css:195 (inline target padding)
- scenario: A clickable removable pill in an RTL paragraph puts its label first on the right and its remove control last on the left. The target extends its initial box to the physical left and its tail to the physical right, so it misses the leading right and trailing left decoration it is supposed to cover.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical sides used for inline start and end
- confidence: likely

## A CSS variable supplied as padding drops shape insets
- where: packages/ui/src/components/Badge/Badge.tsx:102 (badgeStyle)
- scenario: Set padding to var(--chip-pad) with --chip-pad set to 4px on a ribbon badge. liftPadding emits an inline padding shorthand, which overrides the stylesheet's per-side sums and leaves out the ribbon's computed insets. The same 4px supplied directly adds the insets and keeps text clear of the outline.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/Badge.module.css
- size: design
- cause: shorthand fallback bypasses inset arithmetic
- confidence: sure

## A valid unitless zero in the padding string discards the badge's padding and insets
- where: packages/ui/src/components/Badge/Badge.module.css:90 (badge padding)
- scenario: Give a ribbon badge padding="0 6px". The zero is copied verbatim into the top and bottom custom properties, and calc(0 + 0px) mixes a number with a length. The resulting shorthand is invalid at computed-value time, so the badge loses even the valid horizontal 6px and its ribbon insets.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: line
- cause: CSS shorthand zeros used as numbers in length arithmetic
- confidence: sure

## Plaque badges never receive their plaque text shadow
- where: packages/ui/src/components/Badge/Badge.module.css:151 (plaque content selector)
- scenario: Render a solid Badge with shape="plaque". Plaque always resolves to a composed base, so Badge writes data-shape="compose" and the plaque text-shadow selector never applies to its lettering.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: line
- cause: shape styling keyed to a rendering-mode attribute
- confidence: sure

## An underlined parent link still underlines an inline pill or plain badge
- where: packages/ui/src/components/Badge/Badge.module.css:23 (badge text decoration)
- scenario: Render a pill badge inside an underlined text link. The parent link's decoration propagates through the inline badge and its inline content. Setting text-decoration to none on the badge and its descendants does not cancel a parent's propagated decoration, so the badge remains underlined despite the stated behavior.
- evidence: read
- severity: low
- fix:
- size: design
- cause: descendant text-decoration cannot cancel an ancestor's line
- confidence: sure

## A tooltip gives a badge with rich label content an unnamed image role
- where: packages/ui/src/components/Badge/Badge.tsx:184 (Badge)
- scenario: Set a tooltip on a passive Badge whose children are <strong>Draft</strong>, without an explicit aria-label. The root becomes a focusable image, but the accessible-name fallback only handles primitive children. The image role hides the label's subtree from assistive technology, leaving only the tooltip description when it opens.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts, packages/ui/src/components/Badge/BadgeLabel.tsx
- size: design
- cause: image semantics applied without a usable name
- confidence: sure

## Gallery controls appear editable even where their values are discarded
- where: packages/ui/src/components/Badge/Badge.stories.tsx:78 (LookVariantMatrix)
- scenario: Change Padding or Shape Params in LookVariantMatrix. The controls come from the shared meta, but the render forwards only shape, size, and label from args, so no cell changes. Sizes and PeerTints likewise omit these inputs while leaving their controls visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom renderers leave inherited controls enabled for omitted args
- confidence: sure

## Nested default-size badges inherit the outer badge's size
- where: packages/ui/src/components/Badge/Badge.module.css:27 (badge size selectors)
- scenario: Put a default-size Badge inside an xs badge's label. The inner badge has data-size="sm", but that size only uses fallbacks for the font, padding, and gap variables. The corresponding custom properties inherit from the xs badge, so the inner badge renders with xs typography and padding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: default size variables inherit instead of resetting
- confidence: sure

## A style override can desynchronize wrapping decoration from the removable label's hit area
- where: packages/ui/src/components/Badge/Badge.tsx:191 (Badge)
- scenario: Give a wrapped clickable removable pill style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}. The root and label paint cloned fragments, but the rules adding the label's right-side click area to every fragment only run for data-break="clone". The additional painted edge is therefore outside the label's intended hit area.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: style and data attribute use different effective break values
- confidence: sure

## Files read
packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx
<!-- done: 11 findings, files read: 4 -->
