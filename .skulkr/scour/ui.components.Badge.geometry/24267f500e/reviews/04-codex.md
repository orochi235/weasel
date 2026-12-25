## CSS-wide padding keywords invalidate the inset calculation
- where: packages/ui/src/components/Badge/paddingSides.ts:28 (paddingStyle)
- scenario: A badge uses style={{ padding: 'inherit' }} inside a parent with 12px padding. The shorthand becomes four custom-property declarations. CSS interprets inherit on those custom properties themselves, so the badge takes its size defaults instead of inheriting the parent's actual padding.
- evidence: read
- severity: medium
- size: line
- cause: CSS-wide keywords lifted into custom properties
- confidence: sure

## Badge padding variables freeze across CSS-only changes
- where: packages/ui/src/components/Badge/useResolvedPadding.ts:29 (useResolvedPadding)
- scenario: A badge uses padding="var(--chip-padding)" and a media query changes the inherited variable from 4px to 8px without a React render. The hook has already substituted literal 4px into the badge's inline style and only rereads on commits, so padding stays at 4px.
- evidence: read
- severity: medium
- size: design
- cause: computed CSS values snapshotted on React commits
- confidence: sure

## Vertical writing swaps the dimensions used to draw a composed badge
- where: packages/ui/src/components/Badge/useSvgBox.ts:23 (useSvgBox)
- scenario: A wide or tall composed badge inherits writing-mode: vertical-rl. Its initial bounds have physical width and height, but its first ResizeObserver notification replaces them with logical inline and block sizes. On a 24-by-80 CSS px SVG the geometry calculations then use 80-by-24, distorting pixel-based effects and the focus ring.
- evidence: read
- severity: medium
- size: function
- cause: logical observer sizes treated as physical sizes
- confidence: sure

## Vertical writing fits a badge around transposed content
- where: packages/ui/src/components/Badge/useInsets.ts:63 (useMeasured)
- scenario: A tall vertical label in a quatrefoil badge is initially measured using physical dimensions. The observer then supplies its height as width and its width as height. The fit uses this transposed rectangle with physical insets, so the result can leave the actual label outside the outline.
- evidence: read
- severity: medium
- size: function
- cause: logical observer sizes treated as physical sizes
- confidence: sure

## Opposing declarations make vertical-axis padding count incorrectly toward clearance
- where: packages/ui/src/components/Badge/useInsets.ts:34 (ownPadding)
- scenario: A vertical-rl quatrefoil badge uses style={{ paddingInline: '2px 8px' }}. The padding lifter leaves the two-part declaration inline, so it overrides the top and bottom stylesheet padding. The measurement treats left and right as overridden and subtracts insets from top and bottom even though those sides have none. The fit receives incorrect padding on both axes.
- evidence: read
- severity: medium
- size: function
- cause: fixed horizontal mapping for logical padding
- confidence: sure

## Two-value inline padding defeats fitted insets
- where: packages/ui/src/components/Badge/paddingSides.ts:92 (liftPadding)
- scenario: A horizontal quatrefoil badge uses style={{ paddingInline: '2px 8px' }}. The inline declaration wins over the stylesheet's padding-left and padding-right calculations. The fitter can increase the corresponding inset properties, but these increases never reach actual padding. The same values supplied as physical padding sides retain the fitted clearance.
- evidence: read
- severity: medium
- size: design
- cause: logical shorthand bypasses the per-side inset calculation
- confidence: sure

## Shape-provided effects silently discard a caller's effects
- where: packages/ui/src/components/Badge/composeSpec.ts:36 (resolveCompose)
- scenario: A caller adds effects={[{ type: 'shadow' }]} to a square badge and gets a shadow, then changes shape to cloud and loses it. Square has no built-in effect list, while cloud's puffs replace the whole caller list. The same shadow is supported by the composed drawing pipeline and can layer over the puffs.
- evidence: read
- severity: medium
- size: design
- cause: built-in effects and caller effects are mutually exclusive
- confidence: sure

## Shrinking a square badge can leave the label outside the outline
- where: packages/ui/src/components/Badge/useInsets.ts:117 (useInsets)
- scenario: A square badge with padding={0} and bloat={-4} draws the horizontal edges 4 CSS px inward. Its rounded-rect base does not declare fitsContent, so fitting skips the displacement and leaves the square's zero top and bottom insets. The composed outline cuts through the content box.
- evidence: read
- severity: medium
- size: design
- cause: displacement clearance gated on the unwarped base
- confidence: sure

## A split tooltip badge can lose its accessible name
- where: packages/ui/src/components/Badge/badgeRoles.ts:50 (useUnnamedImageWarning)
- scenario: A badge with an icon child, tooltip, onRemove and root aria-labelledby renders an outer span with aria-labelledby and an inner tooltip trigger with role="img" but no name. ARIA naming on the outer span does not name the inner image, yet the warning considers the root attribute sufficient.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: name attribute remains on a different element from the role
- confidence: sure

## An explicit-base badge reports a Powerline seam it does not draw
- where: packages/ui/src/components/Badge/powerlineProps.ts:10 (usePowerlineProps)
- scenario: A rounded-rect badge with endCap="chevron" sits before an ordinary badge in a Powerline. It reports the chevron before taking the explicit-base return path. The next badge cuts its start to match a chevron, even though the preceding badge draws its rounded rectangle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/slot.ts
- size: function
- cause: cap registration precedes explicit-base opt-out
- confidence: sure

## Files read

packages/ui/src/components/Badge/BadgeDeco.tsx
packages/ui/src/components/Badge/BadgeLabel.tsx
packages/ui/src/components/Badge/BadgeRoot.tsx
packages/ui/src/components/Badge/badgeRoles.ts
packages/ui/src/components/Badge/catalog.ts
packages/ui/src/components/Badge/composeOutline.ts
packages/ui/src/components/Badge/composeSpec.ts
packages/ui/src/components/Badge/geometry.ts
packages/ui/src/components/Badge/index.ts
packages/ui/src/components/Badge/looks.ts
packages/ui/src/components/Badge/paddingSides.ts
packages/ui/src/components/Badge/powerlineProps.ts
packages/ui/src/components/Badge/registryEntry.ts
packages/ui/src/components/Badge/registryTable.ts
packages/ui/src/components/Badge/types.ts
packages/ui/src/components/Badge/useCrawlPhase.ts
packages/ui/src/components/Badge/useFocusOwner.ts
packages/ui/src/components/Badge/useInsets.ts
packages/ui/src/components/Badge/useResolvedPadding.ts
packages/ui/src/components/Badge/useSvgBox.ts
packages/ui/src/components/Badge/variantIcons.ts

<!-- done: 10 findings, files read: 21 -->
