## Unitless zero padding drops the entire computed padding
- where: packages/ui/src/components/Badge/Badge.module.css:90 (.badge)
- scenario: Pass the valid CSS shorthand `padding="0 8px"` to a shaped badge. The vertical sides become expressions such as `calc(0 + 3px)`, which mix a number and a length. The padding shorthand becomes invalid at computed-value time, losing both the requested horizontal padding and the shape's clearance.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: unitless zero interpolated into length arithmetic
- confidence: sure

## A CSS variable padding shorthand bypasses shape clearance and label hit sizing
- where: packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)
- scenario: Pass `padding="var(--chip-padding)"` with `--chip-padding: 4px 18px`. The helper emits an inline padding shorthand that replaces the stylesheet's inset-adjusted padding. On a composed shape, content can intrude into the silhouette. On a removable clickable pill, the label still stretches by the default side values and leaves part of the custom padding outside its hit area.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/Badge.module.css
- size: design
- cause: raw padding fallback bypasses shared side values
- confidence: sure

## Inline removable badges put the expanded hit regions on the wrong ends in RTL
- where: packages/ui/src/components/Badge/Badge.module.css:191 (.badge inline hit regions)
- scenario: Put a clickable removable pill in an Arabic paragraph with `dir="rtl"`. The label starts at the right and the remove control sits at the left. The label head still extends to the physical left, while the tail reserves space to the physical right, leaving the right-hand start padding outside the label's hit region and putting the tail's spacing on the wrong edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical side properties on direction-dependent label edges
- confidence: likely

## Outer badges apply their inline layout rules to nested badges
- where: packages/ui/src/components/Badge/Badge.module.css:104 (.badge inline content selectors)
- scenario: Put a removable square badge inside a passive pill's children. The outer pill matches the inner square's `.content` and forces it to `display: inline`, replacing the inner badge's baseline flex layout and losing the intended flex behavior of the label and remove control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant selectors cross badge root boundaries
- confidence: sure

## Changing a focused badge between root and label actions can leave a stale focus ring
- where: packages/ui/src/components/Badge/Badge.tsx:155 (Badge)
- scenario: Focus a clickable badge, then enable its remove action while keeping the badge mounted. The focused root button is replaced with a span and a new label target. Removing the focused DOM node does not reliably deliver the React blur handler, so the preserved `focused` state can paint the new badge as focused while neither target has focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus state survives replacement of its DOM target
- confidence: likely

## Solid muted badges can give the remove glyph the opposite ink from the label
- where: packages/ui/src/components/Badge/Badge.module.css:255 (.remove)
- scenario: Render a solid low-emphasis removable badge on a light surface with dark surrounding text. Its fill resolves the currentColor-based muted token against that surrounding dark text and its label turns white. The remove button evaluates the same relative-color expression again against the inherited white label ink and picks near-black, leaving a dark glyph over the dark fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: relative foreground recomputed on the remove button
- confidence: sure

## Style overrides can clone the pill while leaving its hit target in slice mode
- where: packages/ui/src/components/Badge/Badge.tsx:191 (Badge)
- scenario: Give a wrapped removable clickable pill `style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}`. Its border and padding clone at each wrap, but the clone-specific hit sizing is gated on `data-break`, which only tracks the separate `breakStyle` prop. The right padding of intermediate fragments lacks the corresponding label extension.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: painting and hit testing read different break settings
- confidence: sure

## The plaque's label shadow rule never matches a plaque badge
- where: packages/ui/src/components/Badge/Badge.module.css:151 (.badge plaque label selector)
- scenario: Render `<Badge shape="plaque">Label</Badge>`. The plaque shape always resolves to a rounded-rect composition, so Badge emits `data-shape="compose"` and skips the plaque-specific text shadow.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: line
- cause: selector uses the requested shape while the attribute names its rendering mode
- confidence: sure

## Story controls offer values that never reach the preview
- where: packages/ui/src/components/Badge/Badge.stories.tsx:80 (LookVariantMatrix), packages/ui/src/components/Badge/Badge.stories.tsx:151 (Sizes), packages/ui/src/components/Badge/Badge.stories.tsx:256 (ComposeShowcase), packages/ui/src/components/Badge/Badge.stories.tsx:372 (StatusPills)
- scenario: Change Variant in the look matrix, edit Shape Params in Sizes, select a different Shape or edit the label in Compose Showcase, or change Size in Status Pills. Forge inherits the meta controls for those fields, but the previews hardcode or ignore their values. Each control should change the preview or be hidden on that story. Peer Tints and the other fixed examples also inherit controls they never read.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story renders override or discard inherited args without hiding their controls
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 9 findings, files read: 4 -->
