## Vertical writing swaps the SVG dimensions after resize
- where: packages/ui/src/components/Badge/useSvgBox.ts:22 (useSvgBox)
- scenario: Put a long composed badge under vertical-rl writing mode. The initial rect has physical width and height, but the observer later stores the tall inline size as width and the narrow block size as height. A 2px focus offset and CSS-pixel effect lengths then use the wrong scale per axis.
- evidence: read
- severity: medium
- size: function
- cause: logical observer sizes treated as physical sizes
- confidence: sure

## Content fitting swaps width and height in vertical writing
- where: packages/ui/src/components/Badge/useInsets.ts:63 (useMeasured)
- scenario: A tall label in a fitted badge inherits vertical-rl. Once the observer fires, the fitter receives the label's tall inline length as its width and its narrow block length as its height, so it fits a different rectangle from the one the label occupies.
- evidence: read
- severity: medium
- size: function
- cause: logical observer sizes treated as physical sizes
- confidence: sure

## Content fitting keeps observing detached nodes when the badge changes element
- where: packages/ui/src/components/Badge/useInsets.ts:48 (useMeasured)
- scenario: Give a fitted badge an href after mounting it as a span. React replaces the root and content DOM nodes, but the ref object and enabled flag stay the same. Subsequent label resizes are missed because the observer still watches the old nodes. The padding reread uses the replacement node but retains the old measured dimensions.
- evidence: read
- severity: medium
- size: function
- cause: observer keyed by ref object instead of attached node
- confidence: sure

## Composed decoration keeps stale dimensions after the root is replaced
- where: packages/ui/src/components/Badge/useSvgBox.ts:12 (useSvgBox)
- scenario: Add an href to an existing composed badge, then change its label length. The span becomes an anchor with a different SVG node, but the base module and ref object keep their identities. The observer stays attached to the old SVG, so offsets and effects continue to use stale dimensions.
- evidence: read
- severity: medium
- size: function
- cause: observer keyed by ref object instead of attached node
- confidence: sure

## Editing a catalog default vertex changes subsequently rendered badges
- where: packages/ui/src/components/Badge/catalog.ts:22 (badgeBaseDefaults)
- scenario: A polygon editor seeds an editable vertices array with the value from badgeBaseDefaults('polygon'). After narrowing the returned value to an array, it moves the first vertex in place. The outer object is copied, but Polygon.build still uses that same default vertex array for every badge with no vertices override.
- evidence: read
- severity: medium
- size: function
- cause: shallow copy exposes mutable registry defaults
- confidence: sure

## Explicit powerline bases advertise a different seam from the one they draw
- where: packages/ui/src/components/Badge/powerlineProps.ts:10 (usePowerlineProps)
- scenario: A Badge within a Powerline explicitly sets base="powerline" and baseParams.rightEdge to a chevron without setting endCap. The following segment gets a flat start, since this badge reports the default endCap before the explicit-base branch returns its original props.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/slot.ts
- size: design
- cause: the reported cap and rendered edge come from separate props
- confidence: sure

## CSS-wide padding values are embedded inside invalid calc expressions
- where: packages/ui/src/components/Badge/paddingSides.ts:26 (paddingStyle)
- scenario: Give a badge style={{ padding: 'inherit' }} beneath an element with 12px padding. The shorthand is converted to four custom properties containing inherit. The keyword inherits those custom properties, rather than the actual padding, so the badge does not inherit 12px as requested. With 'revert' the same conversion reverts the custom properties instead of reverting padding.
- evidence: read
- severity: low
- size: line
- cause: CSS-wide keywords parsed as lengths
- confidence: sure

## Two-value inline padding leaves the removable label using the default hit-area widths
- where: packages/ui/src/components/Badge/paddingSides.ts:92 (liftPadding)
- scenario: Set style={{ paddingInline: '24px 36px' }} on a removable clickable pill. The root receives the two explicit padding values, but the removable label's hit-area rules read the per-side custom properties, which still hold size defaults. Clicking well inside the expanded start padding can miss the label action. The same mismatch occurs when direction reverses.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: logical shorthand bypasses padding consumed by the hit area
- confidence: sure

## Fitting ignores logical padding longhands that override the fitted insets
- where: packages/ui/src/components/Badge/useInsets.ts:30 (ownPadding)
- scenario: Give a quatrefoil badge style={{ paddingInlineStart: 0 }}. The inline declaration wins over the stylesheet's fitted left padding in LTR. The fitter still assumes the left inset can be applied, so it can report clearance that the rendered label does not have.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: logical longhands bypass the per-side padding conversion
- confidence: sure

## An inward bloat on a rounded rectangle does not reserve clearance for the label
- where: packages/ui/src/components/Badge/useInsets.ts:117 (useInsets)
- scenario: Use base="rounded-rect", bloat={-6}, and padding={0} for a compact label. BadgeDeco shrinks the outline by six pixels, but RoundedRect does not set fitsContent, so the inset hook never evaluates the bloat and the silhouette cuts into the label. The same negative bloat enters the clearance calculation for a fitted base.
- evidence: read
- severity: medium
- size: function
- cause: movement clearance gated on base fitting
- confidence: sure

## A caller-supplied accessible label loses to automatically extracted text
- where: packages/ui/src/components/Badge/badgeRoles.ts:37 (badgeRoles)
- scenario: Render a plain tooltip Badge with visible text 'NY' and labelProps={{ 'aria-label': 'New York' }}. The role resolver synthesizes 'NY' before BadgeRoot or BadgeTarget considers labelProps, so assistive technology announces the abbreviation instead of the caller's accessible name. Adding onRemove preserves the wrong name on the split target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: synthesized name takes precedence over explicit label attributes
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
<!-- done: 11 findings, files read: 21 -->
