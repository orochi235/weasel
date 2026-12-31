## Solid badge ink can match its background near the contrast cutoff
- where: packages/ui/src/components/Badge/Badge.module.css:100 (.badge[data-variant='solid'])
- scenario: Render a solid badge with `tint={cssColorLiteral("oklch(57.942058% 0 0)")}` → the clamped expression produces approximately the same lightness for the fill and label, yielding about 1:1 contrast. The intended foreground is either near-black or white, whichever gives greater contrast.
- evidence: read
- severity: medium
- size: line
- cause: continuous interpolation between foreground choices
- confidence: sure

## Powerline caps point the wrong way under CSS right-to-left direction
- where: packages/ui/src/components/Badge/Badge.module.css:402 (.powerline:dir(rtl))
- scenario: Put a Powerline with a chevron join in a container styled with `direction: rtl` and no HTML dir attribute → the flex row lays its segments out right to left, but the badge keeps its left-to-right cap drawing and padding. The protruding end and the next segment's receiving edge should meet on the opposite sides.
- evidence: read
- severity: medium
- size: function
- cause: :dir matches HTML directionality instead of computed CSS direction
- confidence: sure

## The padding control describes replacement of the shape's insets
- where: packages/ui/src/components/Badge/Badge.stories.tsx:44 (meta)
- scenario: Choose a ribbon and enter `0px` in the padding control → the shape's own cap insets remain, despite the control describing this as padding in place of the shape's own. Badge applies the input in place of size padding and adds the shape insets.
- evidence: read
- severity: low
- size: line
- cause: control text conflates size padding and shape insets
- confidence: sure

## A crawling CSS pill schedules animation work with no visible effect
- where: packages/ui/src/components/Badge/Badge.tsx:217 (Badge)
- scenario: Set the All Shapes story's Crawl slider above zero → its visible pill and plain samples request animation frames and update Badge's phase state along with the patterned samples. The CSS shapes never use that phase, so they repeatedly rerender without changing their output.
- evidence: read
- severity: low
- size: function
- cause: phase loop enabled before checking the resolved outline
- confidence: sure

## Native inherited padding leaves part of a removable pill unclickable
- where: packages/ui/src/components/Badge/Badge.tsx:250 (Badge)
- scenario: Put a clickable removable pill with `padding="inherit"` in a parent with `padding: 24px` → the root gets the full inherited padding, but the label's hit area still extends by the default side variables. Clicking the middle of the leading padding misses the action even though the point is inside the badge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useResolvedPadding.ts, packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: native padding bypasses the side values consumed by the hit area
- confidence: sure

## The remove control shifts along the wrong axis in vertical writing
- where: packages/ui/src/components/Badge/Badge.module.css:303 (.remove)
- scenario: Render a removable pill in `writing-mode: vertical-rl` → the remove control uses a negative top margin, shortening the space reserved for it along the vertical text run, and a bottom offset that also moves it along the run. The control should reserve its width along the text and be centered across the vertical baseline.
- evidence: read
- severity: medium
- size: function
- cause: physical top and bottom offsets assume a horizontal baseline
- confidence: likely

## The Crawl control describes the wrong unit
- where: packages/ui/src/components/Badge/Badge.stories.tsx:48 (meta)
- scenario: Select cloud and set Crawl to 1 → the outline moves one bump step per second, so a multi-bump pattern takes multiple seconds to make a full trip. The control describes the value as cycles per second.
- evidence: read
- severity: low
- size: line
- cause: control text describes a full cycle in place of a bump step
- confidence: sure

## Solid badge ink ignores translucent tint compositing
- where: packages/ui/src/components/Badge/Badge.module.css:100 (.badge[data-variant='solid'])
- scenario: On a white surface, render a solid pill with `tint={cssColorLiteral('rgb(0 0 0 / 20%)')}` → the pill paints light gray and picks white text from the tint's black channels. Near-black ink would be legible on the painted fill.
- evidence: read
- severity: medium
- size: design
- cause: foreground selection ignores fill alpha and background
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 8 findings, files read: 4 -->
