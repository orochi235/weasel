## A tooltip overwrites a role explicitly supplied through labelProps
- where: packages/ui/src/components/Badge/Badge.tsx:204 (Badge)
- scenario: Render a non-removable span badge with tooltip and labelProps={{ role: 'status' }} to announce a changing status. The root takes labelProps and then overwrites the role with img. Passing that same role directly to Badge preserves it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tooltip default checks only the root attributes before overwriting the merged role
- confidence: sure

## Style supplied through labelProps disappears on the root path
- where: packages/ui/src/components/Badge/Badge.tsx:206 (Badge)
- scenario: Pass labelProps={{ style: { cursor: 'help' } }} to a tooltip badge. Without onRemove, the root takes labelProps but its computed style replaces the caller's style. With onRemove, BadgeTarget passes the same style to the tooltip label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed root style replaces rather than merges the label style
- confidence: sure

## Class-based clone decoration leaves the wrapped label's hit area in slice mode
- where: packages/ui/src/components/Badge/Badge.tsx:211 (Badge)
- scenario: Use className to set box-decoration-break: clone on a wrapping removable clickable pill. Every root fragment gets an end cap, but the intermediate cap is outside the label's hit area because the clone-specific hit-area rules need data-break="clone", which only reflects props and inline style.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: design
- cause: inferred break mode ignores the CSS cascade
- confidence: sure

## Removable badge hit area uses the wrong padding sides in vertical writing
- where: packages/ui/src/components/Badge/Badge.module.css:212 (pill/plain target hit area)
- scenario: Set style={{ writingMode: 'vertical-rl', padding: '2px 12px 6px 18px' }} on a clickable removable pill. The inline-start hit area should extend over the top padding for LTR vertical text, but uses the left padding. The block padding uses top and bottom instead of right and left, so the clickable box disagrees with the painted badge on both axes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical-to-logical hit-area mapping assumes horizontal writing
- confidence: sure

## Badge suppresses explicit text decoration on arbitrary label content
- where: packages/ui/src/components/Badge/Badge.module.css:25 (descendant decoration reset)
- scenario: Render a passive badge with <u> or <s> in its children to mark a mnemonic or a superseded value. The browser's underline or strikethrough is removed by the badge-wide reset, even though neither child is a link.
- evidence: read
- severity: low
- fix:
- size: line
- cause: link decoration reset applies to every descendant
- confidence: sure

## The removable link story has no destination in the demo
- where: packages/ui/src/components/Badge/Badge.stories.tsx:179 (LinkRemovable)
- scenario: Activate the label in the Link and removable story. The browser navigates to #badge, but the story renders no element with that ID and therefore gives the link no in-story destination.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fragment URL has no matching target
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 6 findings, files read: 4 -->
