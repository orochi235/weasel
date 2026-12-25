## A two-value logical padding leaves part of a removable badge unclickable
- where: packages/ui/src/components/Badge/Badge.tsx:198 (Badge)
- scenario: Render a pill with onClick, onRemove and style={{ paddingInline: '24px 32px' }}. The real root gets both values, but the label's hit area still reads the default 6px per side, so clicks on the outer padding miss the action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: logical shorthand bypasses the shared padding variables
- confidence: sure

## CSS direction can reverse the label without reversing its hit extensions
- where: packages/ui/src/components/Badge/Badge.module.css:216 (RTL hit area rule)
- scenario: Set style={{ direction: 'rtl' }} and padding="2px 24px 2px 4px" on a clickable removable pill. Inline start moves to the right, but :dir(rtl) uses HTML directionality, so the right edge only gets the 4px start extension.
- evidence: read
- severity: medium
- size: design
- cause: direction selector and logical layout read different sources
- confidence: sure

## Vertical labels extend their click target along the wrong sides
- where: packages/ui/src/components/Badge/Badge.module.css:221 (inline label hit area)
- scenario: Use writingMode: 'vertical-rl' on a clickable removable plain badge with 24px top padding and 4px left padding. The label extends only 4px toward the top in LTR, while the top padding is assigned to the block axis and extends toward the right.
- evidence: read
- severity: medium
- size: design
- cause: physical sides are mapped as if writing mode were always horizontal
- confidence: sure

## A tooltip overrides the explicit role passed through labelProps
- where: packages/ui/src/components/Badge/Badge.tsx:204 (Badge)
- scenario: A focusable status badge with tooltip and labelProps={{ role: 'status' }} is exposed as img. The same role on the root props survives. Without a remove control, labelProps is documented to target that root.
- evidence: read
- severity: low
- size: line
- cause: the fallback role only checks one source of root attributes
- confidence: sure

## A tooltip's text-derived name takes precedence over labelProps aria-label
- where: packages/ui/src/components/Badge/Badge.tsx:214 (Badge)
- scenario: Render a tooltip badge with visible text "QA" and labelProps={{ 'aria-label': 'Quality assurance' }}. The trigger receives aria-label="QA". Adding onRemove produces the same result on the split target because Badge passes the inferred name as if it were an explicit label.
- evidence: read
- severity: medium
- size: function
- cause: label inference runs before the explicit label attributes are merged
- confidence: sure

## A removable tooltip loses the root's aria-labelledby
- where: packages/ui/src/components/Badge/Badge.tsx:238 (Badge)
- scenario: Render a removable tooltip badge with icon-only children and aria-labelledby pointing to an external text label. The span root receives the reference, but the focusable image inside it has no name. The development warning also treats the root reference as a name and stays silent.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: function
- cause: rendering and name validation disagree about which element has the label reference
- confidence: sure

## Root labelProps styles disappear when the remove control is absent
- where: packages/ui/src/components/Badge/Badge.tsx:206 (Badge)
- scenario: Set labelProps={{ style: { textTransform: 'none' } }} on a clickable pill. With onRemove the label keeps its mixed-case text through BadgeTarget's spread. Without onRemove the generated style replaces labelProps.style and the badge uppercases the text.
- evidence: read
- severity: low
- size: function
- cause: generated root style replaces the forwarded label style
- confidence: sure

## A base accepts another base's parameters and silently drops them
- where: packages/ui/src/components/Badge/Badge.tsx:51 (BadgeOwnProps)
- scenario: In ComposeShowcase, change the chamfered-rect example's base to rounded-rect and leave baseParams={{ chamfer: 8 }} in place. The combination typechecks, but the rounded rectangle ignores chamfer. The type can flag the stale parameters when the base changes.
- evidence: read
- severity: low
- size: design
- cause: baseParams is a union independent of the selected base
- confidence: sure

## The default story exposes bloat for a shape that ignores it
- where: packages/ui/src/components/Badge/Badge.stories.tsx:34 (meta)
- scenario: Open Default with its pill shape and drag the bloat slider. Nothing changes because the CSS pill has no composed perimeter. The control should be conditional on a compatible shape or demonstrated in a composed example.
- evidence: read
- severity: low
- size: function
- cause: the shared controls show compose-only settings for CSS shapes
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 9 findings, files read: 4 -->
