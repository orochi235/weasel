## Asymmetric inline padding leaves the removable label's hit area at the wrong size
- where: packages/ui/src/components/Badge/paddingSides.ts:92 (liftPadding)
- scenario: A removable clickable badge with style={{ paddingInline: '12px 24px' }} applies both lengths to the outer badge, but the label's negative margins and padding still use the default per-side values. Clicking the extra space at the inline start can miss the label action. The label should reach into the actual start padding.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: logical shorthand bypasses the variables used by the label
- confidence: sure

## CSS-wide padding keywords invalidate the badge's padding calculations
- where: packages/ui/src/components/Badge/paddingSides.ts:26 (paddingStyle)
- scenario: With an outer container padded by 12px, a badge with style={{ padding: 'inherit' }} should inherit that padding. Lifting the keyword onto each custom property makes each property inherit its corresponding custom property instead. With no such properties on the container, the stylesheet uses the badge defaults.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: line
- cause: CSS-wide keyword moved to a different property
- confidence: sure

## Empty href changes a link badge into a non-link
- where: packages/ui/src/components/Badge/badgeRoles.ts:27 (chooseElement)
- scenario: A caller uses href="" for a link to the current page. The falsy check renders a span, or a button if onClick is also set, so the badge loses the native link role and navigation for a valid URL reference.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: line
- cause: truthiness test for href presence
- confidence: sure

## Changing a badge into a link strands both geometry observers on removed elements
- where: packages/ui/src/components/Badge/useInsets.ts:66 (useMeasured)
- scenario: Render a badge with base="quatrefoil", then add href and a longer label. BadgeRoot replaces the span and its descendants with an anchor and new descendants. The measurement effect still watches the detached content and root because its ref object and enabled flag are unchanged. The SVG observer has the same problem when its base is unchanged. The added link continues drawing and fitting from stale sizes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useSvgBox.ts
- size: function
- cause: observer lifetime keyed by ref object instead of observed element
- confidence: sure

## Vertical writing swaps the dimensions used to fit badge content
- where: packages/ui/src/components/Badge/useInsets.ts:63 (useMeasured)
- scenario: Put a tall vertical label in a fitted badge with writingMode: 'vertical-rl'. The initial rect gives physical width and height, then ResizeObserver overwrites them with inline and block sizes in reverse physical order. The outline is fitted to a wide, short label and can cut into the real label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useInsets.ts
- size: line
- cause: logical box sizes used as physical dimensions
- confidence: sure

## Vertical writing gives SVG effects the wrong pixel scale
- where: packages/ui/src/components/Badge/useSvgBox.ts:23 (useSvgBox)
- scenario: A tall vertical composed badge with bloat={2} passes swapped width and height to composeOutline after its resize entry. Horizontal and vertical displacements then scale by the wrong ratios and expand by different physical distances.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useSvgBox.ts
- size: line
- cause: SVG axis scales derived from logical box sizes
- confidence: likely

## Fitting subtracts insets from the wrong sides under vertical logical padding
- where: packages/ui/src/components/Badge/useInsets.ts:34 (ownPadding)
- scenario: A vertical fitted badge with paddingInline: '8px 12px' gets plain inline padding on top and bottom. The helper treats left and right as overridden instead. It counts the horizontal shape insets as caller padding and can subtract top and bottom insets that were never applied.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: physical-to-logical map assumes horizontal writing
- confidence: sure

## Padding variables stop responding to ancestor CSS changes
- where: packages/ui/src/components/Badge/useResolvedPadding.ts:36 (useResolvedPadding)
- scenario: A badge uses padding="var(--chip-padding)" and a media query changes the inherited variable from '2px 6px' to '4px 12px'. The committed per-side styles contain the old literals. Resizing the viewport without a Badge commit leaves the old padding in place, where the CSS variable should remain responsive.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: design
- cause: reactive CSS value replaced by a render-time snapshot
- confidence: sure

## Fallback variables supplying a padding shorthand bypass per-side geometry
- where: packages/ui/src/components/Badge/useResolvedPadding.ts:35 (useResolvedPadding)
- scenario: A removable composed badge uses padding="var(--local-pad, var(--theme-pad))" with only --theme-pad defined as '4px 12px'. The hook substitutes the literal fallback var(), which liftPadding still sees as an unresolved shorthand and writes as plain padding. The CSS resolves it on the root, while the label hit area and shape insets lack the corresponding per-side padding.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: fallback substitution stops after one reference
- confidence: sure

## Explicit-base Powerline segments advertise an edge they do not draw
- where: packages/ui/src/components/Badge/powerlineProps.ts:10 (usePowerlineProps)
- scenario: Put a badge with base="rounded-rect" and endCap="chevron" ahead of an ordinary Powerline badge. The slot reports the chevron to the next segment before the explicit-base early return. The rounded rectangle draws its own edge, so the next badge draws a matching cutout against an edge with no corresponding protrusion. The reported seam should correspond to the rendered segment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/slot.ts
- size: design
- cause: cap reporting runs even when slot geometry is skipped
- confidence: sure

## Adding an effect works on square but silently drops it on cloud
- where: packages/ui/src/components/Badge/composeSpec.ts:36 (resolveCompose)
- scenario: Pass effects={[{ type: 'shadow' }]} to a square badge and then change its shape to cloud. Both take the same effects prop and draw through composition, but square draws the shadow and cloud drops it because the cloud already supplies puffs. The prop should reach the composed badge or the API should reject combinations where it has no effect.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: design
- cause: shape-generated effects replace caller effects wholesale
- confidence: sure

## Catalog recipes change the outline's size when replayed as explicit composition
- where: packages/ui/src/components/Badge/catalog.ts:62 (badgeShapeComposition)
- scenario: Draw a cloud badge and replay badgeShapeComposition('cloud') on a badge with the same label and padding. The original adds cloud insets of 6px vertically and 8px horizontally, while replay applies the rounded-rect base's 0px and 4px insets. The returned recipe draws a smaller box and can change the repeat count of its puffs, despite the documented outline equivalence.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeSpec.ts, packages/ui/src/components/Badge/Badge.tsx
- size: design
- cause: exported recipe omits the shape's layout insets
- confidence: sure

## An outer aria-labelledby suppresses the warning for an unnamed removable tooltip label
- where: packages/ui/src/components/Badge/badgeRoles.ts:50 (useUnnamedImageWarning)
- scenario: An icon-only removable tooltip badge receives aria-labelledby on Badge itself. Badge puts the attribute on the outer span, while BadgeTarget puts role="img" and tooltip focus on the inner label. The focusable image remains unnamed, but the development check accepts the outer span's name and stays silent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: name detection ignores which element owns the attribute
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

<!-- done: 13 findings, files read: 21 -->
