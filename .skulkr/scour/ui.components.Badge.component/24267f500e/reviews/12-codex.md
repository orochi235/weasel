## The badge drops style overrides on an unsplit label
- where: packages/ui/src/components/Badge/Badge.tsx:206 (Badge)
- scenario: Pass labelProps={{ style: { textTransform: 'none' } }} to preserve mixed case on a clickable badge. On a removable badge the style reaches the inner action element. Without onRemove, the action lives on the root, but its computed Badge style replaces the entire labelProps.style and the caption is uppercased.
- evidence: read
- severity: low
- fix:
- size: line
- cause: computed root style replaces forwarded label style
- confidence: sure

## Adding a remove button leaves the label's accessible name reference on the wrapper
- where: packages/ui/src/components/Badge/Badge.tsx:238 (Badge)
- scenario: A badge with onClick and aria-labelledby pointing to the full status label uses that reference to name its button. Add onRemove and the reference stays on the outer span. The focusable label now uses its own content as its name, or has no name for icon-only content. The unnamed-image warning also accepts the stranded reference for a split tooltip badge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: function
- cause: only aria-label is routed to the split target
- confidence: sure

## A plain tooltip badge replaces the role supplied through labelProps
- where: packages/ui/src/components/Badge/Badge.tsx:204 (Badge)
- scenario: A display-only status badge with tooltip and labelProps={{ role: 'status' }} places its label props on the root but overwrites the status role with img. Passing role="status" directly preserves the role, including its live-region semantics.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: line
- cause: fallback checks root props alone after merging label props
- confidence: sure

## Two-value inline padding leaves a dead strip on a removable badge
- where: packages/ui/src/components/Badge/Badge.module.css:220 (inline label hit area)
- scenario: Set style={{ paddingInline: '24px 32px' }} on a clickable removable pill. The root gets the full padding, but the target's hit extension still uses the default 6px side variables. Clicking the visible leading padding beyond that extension misses the action. Using physical paddingLeft and paddingRight with the same values feeds the hit-area variables.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: logical shorthand bypasses shared padding variables
- confidence: sure

## CSS-controlled RTL swaps the label's hit extensions when padding is asymmetric
- where: packages/ui/src/components/Badge/Badge.module.css:216 (inline label hit area)
- scenario: Place a clickable removable pill with padding="2px 24px 2px 6px" in a container using CSS direction: rtl. Without an HTML dir override, :dir(rtl) does not match, while logical margin and padding follow CSS direction. The label reaches only the left-side amount into the wider right edge and reaches too far on the left. An ancestor dir="rtl" selects the correct mapping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: HTML direction selector paired with CSS logical properties
- confidence: sure

## Vertical writing applies the badge's hit extension to the wrong sides
- where: packages/ui/src/components/Badge/Badge.module.css:220 (inline label hit area)
- scenario: Render a clickable removable pill with style={{ writingMode: 'vertical-rl' }} and padding="20px 2px 4px 8px". The inline start is the top, but its hit extension is computed from the left padding. A pointer on the visible top padding can miss the label, and the hit area extends too far on other sides. It should follow the same physical sides as the decoration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hardcoded horizontal mapping of physical to logical sides
- confidence: sure

## The ribbon wrapping example claims the atomic badge fragments
- where: packages/ui/src/components/Badge/Badge.stories.tsx:229 (InlineWrapping)
- scenario: Open the inline-wrapping story and narrow its column. The third sample says the ribbon badge wraps because of width, but ribbon uses the atomic inline-flex layout and moves as a single badge. Its text can break inside that box, while the silhouette never fragments across the surrounding paragraph's lines as the pill does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: example conflates label wrapping with inline fragmentation
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 7 findings, files read: 4 -->
