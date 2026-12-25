## A tooltip replaces the explicit name supplied through labelProps
- where: packages/ui/src/components/Badge/Badge.tsx:215 (Badge), :238 (Badge)
- scenario: A status badge with tooltip, visible text "A", and labelProps={{ 'aria-label': 'Approved' }} is announced as "A". The generated text name wins over the explicit name on the trigger, including when onRemove moves the trigger to the label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: function
- cause: inferred name takes precedence over label attributes
- confidence: sure

## The default tooltip role overrides a role supplied through labelProps
- where: packages/ui/src/components/Badge/Badge.tsx:204 (Badge)
- scenario: A plain tooltip badge supplied role="status" at the root keeps its live-region semantics. Supplying the same role through labelProps on that root makes it an image and loses the live-region semantics.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default role checks only the root attribute bag
- confidence: sure

## Removable inline badges extend the label toward the wrong edges in vertical text
- where: packages/ui/src/components/Badge/Badge.module.css:212 (inline label hit-area rules)
- scenario: In vertical-rl text, a clickable removable pill with padding="12px 3px 8px 2px" has its inline start at the top and its block start at the right. The target extends at inline start by the left padding and at block start by the top padding, leaving part of the painted badge unclickable and extending the hit area outside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical hit-area values assume horizontal writing
- confidence: sure

## A removable badge strands its root aria-labelledby away from the tooltip trigger
- where: packages/ui/src/components/Badge/Badge.tsx:200 (Badge), :238 (Badge)
- scenario: A removable icon-only badge with tooltip and aria-labelledby pointing at surrounding text puts the reference on the wrapping span. The focusable image inside receives neither that reference nor a fallback name. The same reference names the trigger before onRemove is added, and the warning helper counts the root reference even in the split case.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: function
- cause: the split forwards aria-label but strands aria-labelledby
- confidence: sure

## A stylesheet can clone badge decoration without cloning its hit area
- where: packages/ui/src/components/Badge/Badge.tsx:211 (Badge)
- scenario: A clickable removable pill in a paragraph uses className to apply box-decoration-break: clone. When it wraps, the root paints a closing edge on each fragment. The label inherits clone but retains the slice hit-area rules because data-break is unset, so the painted closing padding on earlier fragments has no button target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: the hit-area selector uses prop values independently of the CSS cascade
- confidence: sure

## An unsplit badge drops styles passed to its action element through labelProps
- where: packages/ui/src/components/Badge/Badge.tsx:206 (Badge)
- scenario: A caller uses labelProps={{ style: { textTransform: 'none' } }} on a clickable badge to preserve mixed-case text. The split label honors the style when onRemove is present. With onRemove absent the root takes the action, but its generated style overwrites the forwarded label style and the text becomes uppercase.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the root style overwrites the merged label attributes
- confidence: sure

## The removable wrapping demo clips overflowing content while being resized
- where: packages/ui/src/components/Badge/Badge.stories.module.css:62 (.resizable)
- scenario: Drag the RemovableWrapping demo narrower than its final flex row. The row has no wrapping enabled, so once its items reach their minimum widths, overflow: hidden clips the right edge of the row, including the trailing baseline sample. The demo's resize control can hide the content whose alignment it is meant to show.
- evidence: read
- severity: low
- fix:
- size: line
- cause: resize width is unconstrained while overflow is clipped
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx
<!-- done: 7 findings, files read: 4 -->
