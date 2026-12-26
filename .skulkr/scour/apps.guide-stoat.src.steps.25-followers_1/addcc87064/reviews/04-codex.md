## A straight horizontal or vertical Box drag commits a box with no area
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:28 (BoxInsert commit)
- scenario: With Box active and snapping off, drag horizontally across the page without changing y and release. The insert overlay suppresses the zero-height preview, but this commit still creates a box and label, selects the box, and records Draw box. A drag whose box has no area should leave the scene and selection as they were.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing drawable-extent check at commit
- confidence: sure

## Box draws escape the entered group
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:37 (BoxInsert commit)
- scenario: Double-click Work to enter its group, switch to Box, and drag inside the group. The insert action resolves the entered group as its container, but the custom commit resolves the page from the press point alone. The box becomes a sibling of the group and cannot be picked while the group remains entered.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: custom insert omits the current insert container
- confidence: sure

## The permitted sidebar width clips the overview
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:164 (StoatEditor)
- scenario: On a desktop viewport, drag Resize panels down to its permitted 200 px minimum. The sidebar stays 200 px wide while the overview remains 240 px wide even before panel padding. The right edge overflows the sidebar's visible area, so the full overview cannot be seen at once.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.css
- size: function
- cause: sidebar minimum ignores fixed overview width
- confidence: sure

## The overview stops fitting all pages after a few Add page commands
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:161 (StoatEditor)
- scenario: Add three pages to the opening two-page document. Five 600-unit pages in a horizontal run already span at least 3,000 units. Even at the fit helper's minimum zoom of 0.1, the run occupies at least 300 px in the 240 px overview, so its outer pages are cut off instead of being shown together.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: overview fit uses the editing zoom floor
- confidence: sure

## Start’s color slider thumb stays at the old swatch throughout a drag
- where: apps/guide-stoat/src/steps/25-followers/StartColor.tsx:22 (StartColor)
- scenario: Drag Start’s color from its initial blue toward green. The box previews the crossed swatches, but the controlled thumb and its value text still read the stored blue until release. The slider expects the owner to feed each preview back through its thumb props when onInput is supplied.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: controlled thumb is derived only from committed data
- confidence: sure

## Start’s color slider treats translucent palette RGB as the opaque swatch
- where: apps/guide-stoat/src/steps/25-followers/StartColor.tsx:15 (StartColor)
- scenario: Select Start, keep its original palette RGB, and lower its Fill opacity in the Style panel. The slider still reports the blue swatch. Moving off blue and back during the drag previews the old translucent paint, but stepping away and back in separate edits applies opaque blue. Matching the full paint to the palette would let the slider report the translucent paint as outside the palette and select opaque blue directly.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: function
- cause: palette lookup and no-op check compare RGB alone
- confidence: sure

## Files read

apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
apps/guide-stoat/src/steps/25-followers/StartColor.tsx
apps/guide-stoat/src/steps/25-followers/Stoat.css
apps/guide-stoat/src/steps/25-followers/Stoat.tsx
apps/guide-stoat/src/steps/25-followers/StylePanel.tsx

<!-- done: 6 findings, files read: 6 -->
