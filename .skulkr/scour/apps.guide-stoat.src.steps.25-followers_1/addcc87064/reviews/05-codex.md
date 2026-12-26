## A straight box drag commits a box with zero area
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:30 (BoxInsert)
- scenario: With the Box tool active, drag horizontally along one grid line so the snapped start and end have the same y. The custom dep inserts a zero-height box and label, selects the box, and records an undo entry. An area-less rectangle drag should make no node, as the stock insert dep requires.
- evidence: read
- severity: medium
- size: line
- cause: missing degenerate bounds check
- confidence: sure

## The Start color slider announces the original swatch during a preview
- where: apps/guide-stoat/src/steps/25-followers/StartColor.tsx:22 (StartColor)
- scenario: Drag Start from blue to purple and hold the pointer down. Slider's edited thumb changes its numeric value while retaining the caller's static valueText, so its aria-valuetext still names blue although the thumb and canvas preview purple. The spoken value should follow the current thumb.
- evidence: read
- severity: low
- size: function
- cause: fixed value text on an editable thumb
- confidence: sure

## The sidebar can shrink below the overview canvas width
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:255 (StoatEditor)
- scenario: Drag the panel seam to its minimum or set Panels Width to 200 in Preferences. The sidebar uses that width but always mounts a 240 px overview. Its scrolling container clips the overview's right edge until the user scrolls sideways, so the overview no longer shows the full overview in one glance.
- evidence: read
- severity: low
- size: function
- cause: sidebar minimum ignores fixed overview width
- confidence: sure

## Box drawing ignores the entered group
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Enter the opening Work and Done group by double-clicking it, switch to the Box tool, and draw inside it. The insert action resolves the group as the destination through insertInto, but BoxInsert resolves only the page under the drag. The new box is a sibling of the group and stays behind when the group moves. The box should become a child of the entered group. The same placement call also ignores the pinned parent supplied when the insert is replayed.
- evidence: read
- severity: medium
- size: function
- cause: destination lookup omits insertInto and the replay parent
- confidence: sure

## Adding pages eventually cuts the outer pages out of the overview
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:161 (StoatEditor)
- scenario: Use Add page three times from the starter document. Five 600-unit pages need at least 300 px at the fit helper's default minimum zoom of 0.1, even before including the page gaps. The 240 px overview centers the run and cuts off both outer ends instead of fitting all pages.
- evidence: read
- severity: medium
- size: line
- cause: whole-document fit uses the normal editing zoom floor
- confidence: sure

## A long box label clips its page name out of the list
- where: apps/guide-stoat/src/steps/25-followers/Stoat.css:164 (stoat-list-row)
- scenario: Draw a box with a long label through the Label tool option, then look at that box's row in the sidebar. ItemList gives the row nowrap and clips overflow, and the flex name child keeps its automatic minimum width, so it pushes the page name past the clipped edge. The name should truncate inside its own space so that the page stays visible.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.css, apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
- size: function
- cause: flex name retains its intrinsic minimum width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
apps/guide-stoat/src/steps/25-followers/StartColor.tsx
apps/guide-stoat/src/steps/25-followers/Stoat.css
apps/guide-stoat/src/steps/25-followers/Stoat.tsx
apps/guide-stoat/src/steps/25-followers/StylePanel.tsx

<!-- done: 6 findings, files read: 6 -->
