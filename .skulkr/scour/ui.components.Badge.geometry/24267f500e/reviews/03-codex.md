## Replaying a catalog composition changes the badge's fitted box
- where: packages/ui/src/components/Badge/catalog.ts:53 (badgeShapeComposition)
- scenario: Replace a default hexagon badge with one given the catalog's polygon base, baseParams and effects as documented. The named hexagon uses 4px top/bottom and 6px left/right shape insets. The replay uses the polygon base's 0px top/bottom and 4px left/right, so it draws a smaller silhouette around the same label despite the advertised equivalence.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeSpec.ts, packages/ui/src/components/Badge/Badge.tsx
- size: design
- cause: composition omits the shape's inset floor
- confidence: sure

## Two-value logical inline padding bypasses the label hit area
- where: packages/ui/src/components/Badge/paddingSides.ts:92 (liftPadding)
- scenario: Give a clickable removable badge style={{ paddingInline: '12px 20px' }}. The root physically gets the padding inline, but the label hit-area rules still read the old per-side custom properties. The extra space on the start side is outside the label's action, and a fitted outline cannot add its insets to those two sides.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: two-value logical padding bypasses the per-side variables
- confidence: sure

## CSS-wide padding keywords invalidate the badge padding calculation
- where: packages/ui/src/components/Badge/paddingSides.ts:30 (paddingStyle)
- scenario: A composed badge uses padding="unset" to clear the size's spacing. The keyword is written into the four custom properties, where it resets them to their initial state and triggers the size-padding fallback. Clearing the base spacing should leave only the shape inset. With padding="revert", the same problem applies because the inline declaration rolls the custom properties back to their stylesheet values.
- evidence: read
- severity: low
- size: function
- cause: CSS-wide keywords applied to custom properties
- confidence: sure

## A removable action label discards its supplied tab index
- where: packages/ui/src/components/Badge/BadgeLabel.tsx:71 (BadgeTarget)
- scenario: A roving-tabindex toolbar sets labelProps={{ tabIndex: -1 }} on an inactive clickable badge. Adding onRemove changes the root button to a split label and forces tabIndex back to 0, adding the inactive action to the tab order.
- evidence: read
- severity: medium
- size: line
- cause: hard-coded tab index overrides label attributes
- confidence: sure

## Resizing a composed badge in vertical writing mode uses transposed dimensions
- where: packages/ui/src/components/Badge/useSvgBox.ts:23 (useSvgBox)
- scenario: Put a powerline badge with a 6px cap in a vertical-rl container where its SVG is taller than wide. The initial rect measures physical dimensions correctly, then ResizeObserver replaces them with inline size as width and block size as height. The cap's CSS-pixel-to-viewBox conversion then uses the wrong scale.
- evidence: read
- severity: medium
- size: line
- cause: logical dimensions treated as physical dimensions
- confidence: sure

## Content fitting swaps the measured width and height in vertical writing mode
- where: packages/ui/src/components/Badge/useInsets.ts:63 (useMeasured)
- scenario: Give a fitted quatrefoil badge a long label and vertical-rl writing mode. After the observer runs, fitting uses the label's long vertical dimension as its width, and its short horizontal dimension as its height. This grows the insets for a different rectangle than the label occupies.
- evidence: read
- severity: medium
- size: line
- cause: logical dimensions treated as physical dimensions
- confidence: sure

## Replacing the root leaves the SVG size observer on the old node
- where: packages/ui/src/components/Badge/useSvgBox.ts:25 (useSvgBox)
- scenario: Render a composed badge as a span, then supply onClick so it becomes a button and change to a longer label. The DOM replacement creates a new SVG, but the ref object and compose base are stable. The observer stays attached to the detached SVG and the new SVG draws using the old box size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: effect dependencies track the ref container instead of its node
- confidence: sure

## Replacing the root leaves inset fitting on the old content node
- where: packages/ui/src/components/Badge/useInsets.ts:66 (useMeasured)
- scenario: Turn a fitted quatrefoil badge into a link by setting href, and replace its short label with a long one. The content element is remounted, but ref and enabled stay the same so the observer never measures the new content. The per-commit padding check only updates padding, leaving the old content dimensions in the fit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: effect dependencies track the ref container instead of its node
- confidence: sure

## Inherited padding variable changes can leave the badge using an old value
- where: packages/ui/src/components/Badge/useResolvedPadding.ts:41 (useResolvedPadding)
- scenario: A badge uses padding="var(--chip-padding)" and its ancestor assigns the variable in a responsive media query. After the first commit the badge's inline side values contain resolved lengths. A viewport change flips the ancestor's variable with no React render, leaving the badge at its original padding.
- evidence: read
- severity: medium
- size: design
- cause: computed CSS variable replaced with a commit-time snapshot
- confidence: sure

## Offscreen crawling badges still render every frame
- where: packages/ui/src/components/Badge/useCrawlPhase.ts:26 (useCrawlPhase)
- scenario: Scroll a list of crawling badges out of view within a visible tab. The loop has no element target, so useVisibleRaf gates only on document visibility and each badge keeps updating phase and rebuilding its outline.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: line
- cause: visibility loop has no badge target
- confidence: sure

## Explicit-base Powerline segments can report an edge they never draw
- where: packages/ui/src/components/Badge/powerlineProps.ts:10 (usePowerlineProps)
- scenario: In a Powerline row, the first badge has base="rounded-rect" and endCap="chevron", followed by an ordinary badge. The first draws its explicit rounded rectangle, yet registers a chevron; the second draws a chevron cut-in against an edge with no matching protrusion.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/slot.ts
- size: function
- cause: end cap registered before testing the base override
- confidence: sure

## Negative bloat can put a rounded-rectangle outline inside its label
- where: packages/ui/src/components/Badge/useInsets.ts:117 (useInsets)
- scenario: Give a square badge padding={0} and bloat={-3}. The rounded-rectangle base has no fitsContent flag, so its outline moves 3px inward at the middle of the top and bottom while the badge keeps zero top and bottom clearance. The content box crosses the outline.
- evidence: read
- severity: medium
- size: function
- cause: displacement clearance gated on base fitting
- confidence: sure

## Fitting misattributes vertical logical padding to the wrong sides
- where: packages/ui/src/components/Badge/useInsets.ts:34 (ownPadding)
- scenario: On a fitted badge in vertical-rl, set style={{ paddingInline: '8px 12px' }}. Its plain inline declaration overrides top and bottom padding, but ownPadding assumes it overrides left and right. The fit subtracts insets from the overridden sides and counts existing insets as extra caller padding on the other sides.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded horizontal writing axes
- confidence: sure

## A split tooltip's fallback name hides the supplied label name
- where: packages/ui/src/components/Badge/BadgeLabel.tsx:46 (BadgeTarget)
- scenario: A removable plain badge displays "NYC", has a tooltip, and sets labelProps={{ 'aria-label': 'New York City' }}. badgeRoles synthesizes "NYC" and BadgeTarget gives that fallback priority over the explicit label name. The focusable image is announced as the abbreviation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts, packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: generated and explicit accessible names have the same precedence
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

<!-- done: 14 findings, files read: 21 -->
