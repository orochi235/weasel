## Canceling a stencil drag by switching windows can still insert a box
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:75 (StencilPalette)
- scenario: Drag a stencil, switch windows while holding the mouse button, then return and release over the original button. Blur cancels the carry and removes its ghost, but the release can still click the stencil and insert it at the center of the main canvas. Canceling the drag should also suppress its release click.
- evidence: read
- severity: medium
- size: function
- cause: release suppression handles Escape only
- confidence: sure

## The Escape release watcher survives palette unmount
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:79 (StencilPalette)
- scenario: Start a stencil drag, press Escape while holding the pointer down, and navigate away from the chapter with the keyboard before releasing. The carry was removed from the cleanup set and its replacement pointer session was never added. Its document listeners survive the palette and can still arm a window click suppressor on release.
- evidence: read
- severity: low
- size: function
- cause: untracked pointer session after cancel
- confidence: sure

## Holding Enter on a stencil inserts repeated boxes
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:94 (StencilPalette)
- scenario: Tab to a stencil button and hold Enter until keyboard repeat. The native button activates again on repeated Enter keydowns, and every click submits another stencil, creating overlapping boxes and multiple undo entries for one key press. A single held activation should insert one box.
- evidence: read
- severity: low
- size: function
- cause: repeated native button activation goes directly to ingestion
- confidence: sure

## The style picker recalls another box's paint
- where: apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx:31 (PaintRow)
- scenario: Open Fill on Done, which starts with a gradient, switch its fill to Solid, then select Start and switch Start's fill to the same gradient kind. The field retains the previous box's gradient and offers it on Start instead of seeding a gradient from Start's paint. The control's remembered paint kinds should belong to the current selection.
- evidence: read
- severity: medium
- size: line
- cause: missing PaintField subject for the selection
- confidence: sure

## A dropped picture can disappear from the Boxes list
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:23 (listedOf)
- scenario: Unlock the backdrop layer in Paint order, then drop an image on the pasteboard outside both pages. The image uses the standard insert dep and lands on the first shown unlocked layer, now the backdrop. It can be selected on the canvas, but has no row or range position in the Boxes list, which promises a row for every picture.
- evidence: read
- severity: low
- size: line
- cause: the list restricts pictures to the boxes layer
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx

<!-- done: 5 findings, files read: 7 -->
