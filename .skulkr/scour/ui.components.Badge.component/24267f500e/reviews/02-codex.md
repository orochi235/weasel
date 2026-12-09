## RTL removable badges leave their leading padding outside the label hit area
- where: packages/ui/src/components/Badge/Badge.module.css:195 (inline target hit area)
- scenario: Render a clickable, removable pill with dir="rtl" and padding="1px 24px 1px 4px". The label extends into physical left padding and its trailing pseudo-element also extends to the right. The leading padding is on the right in this layout, before the label and away from its trailing pseudo-element, so clicking that painted padding misses the action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical sides used for inline start and end
- confidence: sure

## Hovering a nested Badge action changes an unrelated ancestor Badge's color
- where: packages/ui/src/components/Badge/Badge.module.css:234 (action hover selector)
- scenario: Put a clickable removable Badge inside a passive outline Badge's label. Hovering the inner label also matches the outer Badge's descendant :has() and changes the outer border color. Only the inner Badge owns the hovered action.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unscoped descendant hover selector
- confidence: sure

## Inline Badge decoration overrides can leave the split hit area in slice mode
- where: packages/ui/src/components/Badge/Badge.tsx:191 (Badge)
- scenario: Give a wrapping clickable removable pill style={{boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}. The style override clones the painted border and padding on each line, but data-break stays unset, so the label lacks the clone-specific inline-end hit area and clicks on a fragment's closing padding can miss.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit-area mode ignores effective style
- confidence: sure

## Badge focus rings can survive replacement of the focused element
- where: packages/ui/src/components/Badge/Badge.tsx:156 (Badge)
- scenario: Focus a clickable pill, then enable onRemove without remounting Badge. The focused button is removed and replaced by a span containing a new label action. In Chromium, removing a focused DOM node does not fire blur on it, so focused can remain true and the replacement badge paints a ring while focus is elsewhere.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus state survives replacement of its DOM target
- confidence: likely

## Ancestor link underlines remain visible through Badge labels
- where: packages/ui/src/components/Badge/Badge.module.css:23 (base badge text decoration)
- scenario: Place a passive pill inside an underlined text link. The stylesheet promises to suppress the underline over the chip, but text-decoration: none on descendants does not cancel an ancestor's propagated text decoration, and a pill's inline label remains in the same inline formatting context.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant text decoration cannot cancel propagated underline
- confidence: sure

## Unitless zero in a padding string discards the other sides
- where: packages/ui/src/components/Badge/Badge.module.css:90 (padding and inset calculation)
- scenario: Render a pill with padding="0 12px". The padding helper emits the valid shorthand's unitless zero as a custom property, but calc(0 + 0px) mixes a number and a length. This invalidates the entire computed padding shorthand, losing the requested 12px on both sides.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: line
- cause: bare CSS zeros enter length arithmetic
- confidence: sure

## Variable-backed padding leaves part of a removable pill unclickable
- where: packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)
- scenario: Put a clickable removable pill beneath a parent defining --chip-padding: 4px 24px and set padding="var(--chip-padding)". The helper applies the shorthand directly to the root, so the painted badge has 24px side padding, while the split label's hit area still uses the default 6px side padding. Clicking the exposed portion misses the action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/Badge.module.css
- size: design
- cause: direct padding bypasses hit-area dimensions
- confidence: sure

## An outer inline Badge changes the layout of a nested SVG Badge
- where: packages/ui/src/components/Badge/Badge.module.css:104 (inline content display)
- scenario: Use a removable square Badge inside a plain Badge label. The outer plain Badge matches the inner Badge's content span through the descendant selector and changes it from inline-flex to inline. The inner content loses its flex gap and baseline layout between its label and remove button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: content selector crosses Badge boundaries
- confidence: sure

## Badge stories expose controls that their renderers ignore
- where: packages/ui/src/components/Badge/Badge.stories.tsx:22 (shared argTypes)
- scenario: In LookVariantMatrix change Padding or Grade, in PeerTints change Children or Variant, or in BaselineRow change Size. The inherited controls are visible, but the renderers ignore those args. Sizes also ignores Padding, and ComposeShowcase exposes Children and Shape while fixing each label and using explicit bases that override shape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared controls outlive story-specific overrides
- confidence: sure

## The compose showcase's emphasis samples render with the default danger grade
- where: packages/ui/src/components/Badge/Badge.stories.tsx:267 (ComposeShowcase)
- scenario: Open ComposeShowcase with its default args. URCHIN, STAMP, SCALLOPS and WAVY set their own emphasis but also inherit grade="danger" via the args spread. Grade takes precedence for the edge, so the examples use danger coloring instead of demonstrating the configured high or low emphasis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited grade masks emphasis examples
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 10 findings, files read: 4 -->
