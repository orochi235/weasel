## Next page and Fit page can target hidden paper
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:157 (StoatEditor)
- scenario: Hide a page in Paint order, then cycle with Next page. Paper, content, and caption for that page are hidden, but the view still stops at its empty location. Fit page can then fit the same hidden page. These commands should choose from the visible pages.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: navigation receives all placed pages while rendering uses shown pages
- confidence: sure

## Narrowing Panels cuts off the overview and creates horizontal scrolling
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:262 (StoatEditor)
- scenario: Drag Resize panels to its supported 200px minimum. The fixed 240px overview exceeds the sidebar width, and vertical overflow set to auto makes horizontal overflow scrollable too. The rightmost part of the overview is outside the sidebar viewport until scrolled, so the fitted pages cannot all be seen at once.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.css
- size: function
- cause: fixed overview size exceeds minimum panel width
- confidence: sure

## A box drag with no area inserts a box and replaces the selection
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:34 (BoxInsert)
- scenario: With a box selected, begin drawing another box, move far enough to start a drag, then return to the press point before releasing. The insert action delegates validation to the dep, and this dep inserts a zero-area box and label, records Draw box, and selects the invisible box. A release that draws nothing should decline the insert and let the action restore the prior selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing positive-area check in custom insert dep
- confidence: sure

## The color slider announces the starting swatch during a drag
- where: apps/guide-stoat/src/steps/25-followers/StartColor.tsx:21 (StartColor)
- scenario: Drag Start's color slider from blue to orange and hold the pointer down. The slider draws the draft position and the box previews orange, but the thumb's supplied aria-valuetext still names blue because it comes from the stored fill. The spoken value should follow the draft swatch until commit or cancellation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed thumb value text derived from committed color
- confidence: sure

## Editing the last drawn box's label can recolor it
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:41 (BoxInsert)
- scenario: Draw a box, change the New boxes fill preference, close Preferences, then edit the draw's Label in Last operation. Preferences do not change the scene's history head. The keeper replays the draw, and BoxInsert reads the new preference, so the label edit also replaces the original fill. The same sequence affects stroke color. The preference should apply to a fresh draw, while replay should retain the colors of the operation it is editing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: design
- cause: replay rereads defaults that were never captured in the draw's parameters
- confidence: likely

## Files read

apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
apps/guide-stoat/src/steps/25-followers/StartColor.tsx
apps/guide-stoat/src/steps/25-followers/Stoat.css
apps/guide-stoat/src/steps/25-followers/Stoat.tsx
apps/guide-stoat/src/steps/25-followers/StylePanel.tsx

<!-- done: 5 findings, files read: 6 -->
