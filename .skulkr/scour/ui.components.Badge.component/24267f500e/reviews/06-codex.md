## Inline badges retain the surrounding link's underline
- where: packages/ui/src/components/Badge/Badge.module.css:23 (.badge)
- scenario: Put a default pill badge or a plain badge inside an underlined link. Both shapes and their content use ordinary inline boxes, so the ancestor's underline is painted through the badge label despite text-decoration: none on the badge and its descendants. The stylesheet promises to suppress this underline.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ancestor text decorations propagate through inline boxes
- confidence: sure

## Removable inline badges leave part of their padding outside the label hit area in RTL
- where: packages/ui/src/components/Badge/Badge.module.css:195 (.target)
- scenario: Render a clickable, removable pill with an Arabic label inside a dir="rtl" paragraph. The label starts at the right and the remove control follows on the left. The label extension still adds left padding at its physical left and the generated tail still adds right padding, leaving part of the right-hand start edge without a click target. The badge's decorative padding should activate the label on either writing direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical sides used for directional hit-area extensions
- confidence: likely

## CSS variable padding can paint an inactive edge on a removable badge
- where: packages/ui/src/components/Badge/Badge.module.css:192 (--_hit-left)
- scenario: Give a clickable, removable pill padding="var(--chip-pad)" with --chip-pad set to 4px 24px. The padding helper sets real inline padding on the root, while the target extends by the stylesheet's default 6px horizontal padding plus the border. Clicking the remainder of the left padding strikes the inert root instead of activating the label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: design
- cause: rendered padding and hit-area padding use separate inputs
- confidence: sure

## The focus ring can survive replacement of the focused target
- where: packages/ui/src/components/Badge/Badge.tsx:156 (Badge)
- scenario: Tab to a clickable badge, then add onRemove while keeping the same Badge mounted. Its focused root button is removed and replaced with a span containing a new label target. In Chromium, removing the focused button does not dispatch the blur needed to reset the Badge state, so the new unfocused badge still has data-focused and draws a focus ring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus state outlives the DOM focus target
- confidence: sure

## Common CSS padding strings containing unitless zero erase the badge's padding
- where: packages/ui/src/components/Badge/Badge.module.css:90 (.badge)
- scenario: Render a pill with padding="0 12px". The padding helper preserves the bare 0 in the top and bottom custom properties, and the stylesheet adds it to a length in calc(0 + 0px). The mixed types invalidate the computed padding shorthand, losing the requested 12px horizontal padding as well. Unitless zero is valid in the documented CSS padding input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: unitless zero is inserted into length arithmetic
- confidence: sure

## Setting clone through the style override leaves the clickable label in slice layout
- where: packages/ui/src/components/Badge/Badge.tsx:191 (Badge)
- scenario: Render a wrapping pill with onClick, onRemove and style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}. The fragments each paint their own border and padding, but data-break is unset and the label skips the clone-specific CSS for the right edge and remove control. The additional padding can be visible without extending the label's click area over it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: decoration and hit geometry read different break settings
- confidence: likely

## Solid badges use low-contrast white text on mid-light fills that support dark ink
- where: packages/ui/src/components/Badge/Badge.module.css:77 (.badge[data-variant='solid'])
- scenario: Set a solid badge's tint to oklch(64% 0 0). The clamp selects white for its small label, which gives about 3.36:1 contrast against the fill, below 4.5:1 for ordinary text. The rule's near-black ink would give about 5.59:1 on that same fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: solid ink threshold keeps white beyond its readable range
- confidence: sure

## Compose showcase exposes controls whose values never reach its badges
- where: packages/ui/src/components/Badge/Badge.stories.tsx:258 (ComposeShowcase)
- scenario: Change the label text, shape or grade in this story's controls. Every badge supplies fixed children and grade after spreading args, and every badge has an explicit base that overrides shape. The controls change their displayed values while all ten examples keep the same labels, grades and shapes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story inherits controls for fixed example properties
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 8 findings, files read: 4 -->
