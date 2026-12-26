## Canceling a stencil press can leave a pointer session open after the palette unmounts
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:114 (StencilPalette)
- scenario: Start carrying a stencil, switch windows before releasing, release in the other window, then navigate away from the guide after returning by keyboard. The blur callback starts a second session with no blur or Escape handler. If the original document never sees the release or another event from that pointer, the document listeners and session registry retain the detached stencil row. Unmount should close the release watcher along with the carry.
- evidence: read
- severity: low
- size: function
- cause: release watcher is outside the tracked carry lifetime
- confidence: sure

## A sub-threshold stencil press activates after release outside its cell
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:100 (StencilPalette)
- scenario: Press a stencil a pixel inside the outside edge of its cell, move a couple of pixels into the gap, then release. The carry captures the press immediately. The browser targets the release click at the captured cell, and the threshold check leaves that click unsuppressed, so a box is inserted. Releasing outside a cell should allow the user to back out of a click.
- evidence: read
- severity: low
- size: function
- cause: capture begins before the press is classified as a drag
- confidence: sure

## A picture on the backdrop layer is missing from the Boxes panel
- where: apps/guide-stoat/src/steps/30-kit/SelectionList.tsx:23 (listedOf)
- scenario: Unlock the backdrop layer in Paint order, then drop a small PNG on the pasteboard so its bounds start off both pages. The kit image handler reaches the covered insert dep, whose top-level site takes the first visible unlocked layer, now the backdrop. The image paints and can be picked on the canvas, but the Boxes panel and its range order omit it. The panel promises a row for each picture.
- evidence: read
- severity: low
- size: function
- cause: listing filters by layer before classifying content
- confidence: sure

## Drawing on a hidden Boxes layer records an invisible box
- where: apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:47 (BoxInsert)
- scenario: Turn off Boxes visibility in Paint order, leaving the layer unlocked, then draw a box in the workspace. The hidden pages decline the insert, but the top-level fallback forces the hidden Boxes layer and checks only its lock. The drag adds a history entry for a box and label that appear when the layer is shown. The box insert should decline when its only destination is hidden.
- evidence: read
- severity: medium
- size: line
- cause: the forced top-level destination bypasses visibility
- confidence: sure

## Explicit no-fill and no-stroke insert styles turn into preference colors
- where: apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:54 (BoxInsert)
- scenario: Use Stoat's registered box kind with the documented insert style `{ fill: null, stroke: null }`. The insert contract gives null the meaning of no paint and lets the dep default omitted fields. Both null values fall through to Stoat's preference colors, producing a filled and outlined box.
- evidence: read
- severity: low
- size: line
- cause: nullish fallback merges explicit no paint with omitted paint
- confidence: sure

## A flipped canvas clips away its page caption
- where: apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:12 (PageCaption)
- scenario: Render the caption over a y-up SceneCanvas using the supported negative vertical view scale exercised in SceneCanvas.aims.test.tsx. The projected world top-left is the paper's bottom-left on screen. Subtracting it from the projected opposite corner supplies a negative paper height, so the stylesheet clips the label away even when the full page is visible. The caption should use the top-left and positive dimensions of the screen-space page rectangle.
- evidence: read
- severity: low
- size: line
- cause: projected corners are treated as ordered screen bounds
- confidence: sure

## The sidebar border is on the outside edge in right-to-left layouts
- where: apps/guide-stoat/src/steps/30-kit/Panels.tsx:47 (Panels)
- scenario: Mount Stoat under `dir="rtl"` with room for the sidebar beside the canvas. The flex row puts the sidebar to the left of the seam and the resize handle changes its direction, but the fixed Sidebar side still draws the physical left border on the outer edge. The divider should border the right edge next to the seam.
- evidence: read
- severity: low
- size: line
- cause: sidebar side ignores the row direction already read by the handle
- confidence: sure

## A long page name can hide the box name in the Boxes panel
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:224 (.stoat-list-page)
- scenario: Open a Stoat document with a descriptive page name longer than the sidebar is wide, then open Boxes at the minimum sidebar width. ItemList keeps the row on one line, and the page text cannot shrink. The node-name span shrinks to zero while the enclosing row clips the page name. Each row should leave room to identify its node even when the page name needs truncation.
- evidence: read
- severity: low
- size: line
- cause: unbounded page text in a nonshrinking flex item
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/ActionButton.tsx
apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
apps/guide-stoat/src/steps/30-kit/CommandDialogs.tsx
apps/guide-stoat/src/steps/30-kit/PageCaption.tsx
apps/guide-stoat/src/steps/30-kit/Panels.tsx
apps/guide-stoat/src/steps/30-kit/Preferences.tsx
apps/guide-stoat/src/steps/30-kit/SelectionList.tsx
apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
apps/guide-stoat/src/steps/30-kit/Stoat.css
apps/guide-stoat/src/steps/30-kit/Stoat.fixture.tsx

<!-- done: 8 findings, files read: 10 -->
