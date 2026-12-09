## A bare zero in CSS padding invalidates the badge’s padding
- where: packages/ui/src/components/Badge/Badge.module.css:90 (.badge)
- scenario: Set `padding="0 12px"` on a pill or a shaped badge → the legal CSS shorthand is lifted into sides, but the vertical calculations add the number `0` to a length. The invalid result breaks the entire padding shorthand, including the valid 12px horizontal padding and the shape’s clearance.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: unitless zero interpolated into length arithmetic
- confidence: sure

## Removable inline badges extend their click target in the wrong direction in RTL
- where: packages/ui/src/components/Badge/Badge.module.css:195 (inline .target and remove tail)
- scenario: Put a removable linked pill with Arabic text and asymmetric padding in a paragraph with `dir="rtl"` → the label begins on the right and the remove button follows on the left, but the target's initial extension goes left and the tail's final extension goes right. The right-hand start padding and left-hand end padding do not get the intended hit coverage.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical left/right offsets used for inline start/end
- confidence: likely

## Plain badge text inherits the underline painted by a surrounding link
- where: packages/ui/src/components/Badge/Badge.module.css:23 (.badge)
- scenario: Render `<a href="/docs"><Badge shape="plain">Docs</Badge></a>` in an underlined link → the link's decoration propagates into the badge's inline boxes. Setting `text-decoration: none` on those boxes cannot cancel the ancestor's decoration, so the badge text is underlined despite the stylesheet’s guarantee.
- evidence: read
- severity: low
- fix:
- size: design
- cause: descendant decoration reset cannot stop inline decoration propagation
- confidence: sure

## A removable badge forced to render as a span drops its click action
- where: packages/ui/src/components/Badge/Badge.tsx:155 (Badge)
- scenario: Render `<Badge as="span" onClick={open} onRemove={remove}>Tag</Badge>` without a tooltip → the label click does not call `open`. The same explicit span calls it before `onRemove` is added, and adding a tooltip restores the action by forcing the label to split.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts, packages/ui/src/components/Badge/BadgeRoot.tsx
- size: function
- cause: unsplit removable span discards the click handler
- confidence: sure

## The badge retains its focus ring when a focused label is replaced
- where: packages/ui/src/components/Badge/Badge.tsx:156 (Badge)
- scenario: Focus a removable badge's action label, then remove `onRemove` while leaving its action in place → React replaces the focused label and span root with a native button. The Badge instance keeps `focused=true`, and the removed element can disappear without delivering a blur to React, so the replacement badge paints a focus ring while focus is elsewhere.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus state survives replacement of its DOM target
- confidence: sure

## A custom property used for padding bypasses shape insets and label hit padding
- where: packages/ui/src/components/Badge/Badge.tsx:104 (badgeStyle)
- scenario: Define `--chip-padding: 6px 24px` and pass `padding="var(--chip-padding)"` → the inline padding shorthand overrides the stylesheet's inset calculation, so a shaped badge loses its silhouette clearance. With a removable linked pill the outer padding grows, but the label still computes its hit extension from the size defaults, leaving some visible padding inert.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/Badge.module.css
- size: design
- cause: CSS variable shorthands bypass the per-side padding pipeline
- confidence: sure

## Badge gallery controls are visible even where previews ignore their values
- where: packages/ui/src/components/Badge/Badge.stories.tsx:80 (LookVariantMatrix)
- scenario: Change Padding in Look Variant Matrix, Peer Tints, or Sizes → Forge inherits the visible control from the component metadata but the custom renderers never pass its value to a badge. The same mismatch affects controls on the fixed examples, and Compose Showcase exposes Shape and Badge label content while always using explicit bases and fixed labels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared control metadata survives custom renders that override or discard args
- confidence: sure

## Compose Showcase paints its emphasis examples with the default danger grade
- where: packages/ui/src/components/Badge/Badge.stories.tsx:267 (ComposeShowcase)
- scenario: Open the story with its default controls → URCHIN, STAMP, SCALLOPS, and WAVY explicitly set high or low emphasis, but each also inherits `grade="danger"` from the spread args. Grade wins the badge accent, so these examples all use danger ink or fill instead of their declared emphasis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited grade masks per-example emphasis
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 8 findings, files read: 4 -->
