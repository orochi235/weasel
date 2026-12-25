## CSS-wide padding resets fall back to the badge's size defaults

- where: packages/ui/src/components/Badge/paddingSides.ts:26 (paddingStyle)
- scenario: Set style={{ padding: 'initial' }} on a pill badge. The keyword initializes each custom property to its guaranteed-invalid value, so the stylesheet falls back to the badge's default padding. The explicit CSS reset should produce zero padding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: CSS-wide keywords moved onto custom properties
- confidence: sure

## Two-value inline padding leaves the removable label using stale hit-area dimensions

- where: packages/ui/src/components/Badge/paddingSides.ts:92 (liftPadding)
- scenario: Give a removable pill an action and style={{ paddingInline: '24px 30px' }}. The shorthand changes the root padding, but the label's hit area still reads the default 6px from the per-side custom properties. Clicking the added space beside the label misses its action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.module.css, packages/ui/src/components/Badge/useResolvedPadding.ts
- size: design
- cause: logical padding bypasses hit-area variables
- confidence: sure

## Adding a tooltip stops content fitting from tracking text changes

- where: packages/ui/src/components/Badge/useInsets.ts:48 (useMeasured)
- scenario: Mount an unsplit quatrefoil badge and then add a tooltip. BadgeRoot replaces the bare badge subtree with a TooltipTrigger and Focusable subtree, so the content element and its parent are replaced. The stable ref object and unchanged enabled flag leave the resize observer watching the detached elements. Changing the label afterward should refit the outline to the new content.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: resize subscription keyed to ref object instead of DOM node
- confidence: sure

## Adding a tooltip stops composed outline geometry from tracking SVG size

- where: packages/ui/src/components/Badge/useSvgBox.ts:12 (useSvgBox)
- scenario: Add a tooltip to an existing non-removable cloud badge and then change the label width. BadgeRoot remounts the SVG beneath the tooltip trigger. The base and ref object stay the same, so the observer remains on the old SVG. CSS-pixel puff widths and offsets then draw against stale dimensions.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: resize subscription keyed to ref object instead of DOM node
- confidence: sure

## Vertical writing swaps measured content width and height

- where: packages/ui/src/components/Badge/useInsets.ts:63 (useMeasured)
- scenario: Set writingMode: 'vertical-rl' on a quatrefoil badge with a long label. The observer replaces the initial physical measurement with inlineSize as width and blockSize as height. Fitting then clears a wide short rectangle for content occupying a narrow tall one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: logical resize dimensions treated as physical dimensions
- confidence: sure

## Vertical writing swaps SVG geometry dimensions after resize

- where: packages/ui/src/components/Badge/useSvgBox.ts:23 (useSvgBox)
- scenario: Put a cloud badge in vertical text so its SVG inherits vertical-rl. The first bounding rect supplies physical dimensions, but the observer supplies the vertical inline length as width. BadgeDeco then uses that swapped box to turn CSS-pixel effect offsets into SVG coordinates, stretching their physical distances.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: logical resize dimensions treated as physical dimensions
- confidence: likely

## Vertical padding is attributed to the wrong sides during fitting

- where: packages/ui/src/components/Badge/useInsets.ts:33 (ownPadding)
- scenario: Use a vertical-rl quatrefoil with style={{ paddingInline: '12px 24px' }}. The preserved inline shorthand overrides physical top and bottom padding. ownPadding subtracts the fitted insets from those sides anyway and skips subtraction on the physical left and right, so the fitter receives incorrect clearance on both axes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded horizontal mapping for logical padding
- confidence: sure

## Explicit Powerline base can report a different seam from the one it draws

- where: packages/ui/src/components/Badge/powerlineProps.ts:10 (usePowerlineProps)
- scenario: Use a first child with base="powerline" and baseParams={{ rightEdge: 'chevron' }}, followed by a normal Badge in the same Powerline. The explicit base draws a chevron, but the slot hook reports a flat end because endCap is omitted. The second child starts flat instead of sharing the chevron seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reports endCap independently of the effective base
- confidence: sure

## Inherited padding tokens go stale when CSS changes outside React

- where: packages/ui/src/components/Badge/useResolvedPadding.ts:30 (useResolvedPadding)
- scenario: Use padding="var(--chip-padding)" with an inherited custom property set to 4px normally and 12px in a media query. Once the hook substitutes 4px, resizing across the breakpoint with no React render leaves literal 4px in the badge. The same CSS variable on native padding follows the breakpoint immediately.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: CSS variable snapshots refresh only on React commits
- confidence: sure

## A nested variable fallback loses the removable label's padding hit area

- where: packages/ui/src/components/Badge/useResolvedPadding.ts:35 (useResolvedPadding)
- scenario: Set padding="var(--chip-padding, var(--spacing))" on a removable pill with an action, leave --chip-padding unset, and define --spacing as 20px. Substitution stops at var(--spacing), so liftPadding keeps a native shorthand and the label still uses the default hit-area variables. The outer 20px padding should extend the label target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested fallback left unresolved
- confidence: sure

## Shape effects silently replace explicitly supplied effects

- where: packages/ui/src/components/Badge/composeSpec.ts:36 (resolveCompose)
- scenario: Supply shape="cloud" and effects={[{ type: 'outline' }]} to add an outline treatment. The shape provides a puffs array, so the caller's outline disappears. The same effects prop applies on a composed square whose shape spec omits its effects array.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preset effects and caller effects treated as mutually exclusive
- confidence: sure

## Explicit base parameters are silently discarded without an explicit base

- where: packages/ui/src/components/Badge/composeSpec.ts:32 (resolveCompose)
- scenario: Pass shape="square" with baseParams={{ erosion: 0 }}. BadgeProps accepts the combination, but drawing uses the shape's default erosion of 0.16. Either the override should reach the rounded-rect base or the type should require the base that owns those parameters.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: design
- cause: baseParams accepted independently of base
- confidence: sure

## A removable tooltip badge leaves aria-labelledby on its outer span

- where: packages/ui/src/components/Badge/badgeRoles.ts:50 (useUnnamedImageWarning)
- scenario: Give a removable icon-only tooltip badge aria-labelledby pointing to existing label text. The warning considers it named, but Badge leaves that attribute on the outer span while BadgeTarget receives neither that reference nor an inferred name. The focusable role="img" should receive the accessible name just as it does without onRemove.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx, packages/ui/src/components/Badge/BadgeLabel.tsx
- size: function
- cause: warning reads naming attributes from a different element than the tooltip trigger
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
