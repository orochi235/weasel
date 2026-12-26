## The frame readout keeps reporting a detached canvas's last count
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:23 (FrameReadout)
- scenario: A mounted readout receives a canvas, reports a frame, then receives null when its canvas ref detaches. The effect unsubscribes, but the old count stays on screen indefinitely. A replacement canvas also displays that count against its own total until it paints. The readout should say it is waiting until the current canvas has a frame.
- evidence: read
- severity: low
- fix: Same file
- size: function
- cause: Frame state has no canvas identity or reset
- confidence: sure

## Escape leaves a pointer session outside the palette's teardown
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:117 (StencilPalette)
- scenario: Start carrying a stencil, press Escape while still holding the pointer, then unmount Stoat before releasing. The Escape handler has already deleted the carry from the tracked set, and the replacement session still listens on the document and window. If the release reaches the document, the unmounted palette can still install a window-wide click blocker. Unmount should cancel the replacement session too.
- evidence: read
- severity: low
- fix: Same file
- size: function
- cause: Untracked post-Escape pointer session
- confidence: sure

## Drawing inside an entered group commits the box outside it
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:38 (BoxInsert.commit)
- scenario: Enter the Work/Done group, switch to the Box tool, and draw a box. The canvas publishes the entered group through insertInto, and the insert action uses it to choose the snap parent. BoxInsert passes only the press point to insertSite, so the box becomes a direct child of the page instead of a child of the entered group.
- evidence: read
- severity: medium
- fix: Same file
- size: function
- cause: Commit omits the container and admission deps
- confidence: sure

## Explicit None in insert style becomes the default paint
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:43 (BoxInsert.commit)
- scenario: A caller of the declared box insert kind follows InsertStyle's documented contract and passes style with fill or stroke set to null to request None. The new box gets the corresponding preference color. Omitted fields should use preferences and explicit null should produce no paint.
- evidence: read
- severity: low
- fix: Same file
- size: line
- cause: Nullish fallback conflates None with omitted paint
- confidence: sure

## Long page names can hide both labels in the Boxes list
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:186 (.stoat-list-page)
- scenario: Rename a page to a descriptive name such as “Quarterly planning and department handoff”, then open Boxes with the sidebar at its minimum width. ItemList gives the row inherited nowrap and clips overflow. The page label refuses to shrink and the box name shrinks to zero, leaving only the start of the page name. The row should keep space for both labels and truncate each as needed.
- evidence: read
- severity: low
- fix: Same file
- size: line
- cause: Unbounded nonshrinking page label inside a clipped row
- confidence: sure

## The color slider announces the starting fill throughout a drag
- where: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's color from blue to red and hold the pointer down. The document intentionally keeps the blue fill while a red override previews, so the supplied thumb still has blue's valueText. Slider moves the thumb by updating its numeric value and preserving its other fields, and SliderThumb gives that stale text priority over the current value. The focused slider should expose the previewed swatch while the drag is active.
- evidence: read
- severity: low
- fix: Same file
- size: function
- cause: Static thumb text derived from persisted fill
- confidence: sure

## A locked endpoint blocks Shift-click ranges that keyboard ranges can select
- where: apps/guide-stoat/src/steps/40-export/SelectionList.tsx:81 (SelectionList)
- scenario: Lock Later from the Order tab, open Boxes, click Start, and Shift-click Later. The early return leaves only Start selected. With Start focused, Shift+End over the same rows selects the eligible boxes and groups through the end of the list, skipping Later. The Shift-click range should likewise skip the locked endpoint while including the eligible intermediate rows.
- evidence: read
- severity: low
- fix: Same file
- size: function
- cause: Endpoint eligibility is checked before resolving click intent
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx
apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
apps/guide-stoat/src/steps/40-export/Inspector.tsx
apps/guide-stoat/src/steps/40-export/Panels.tsx
apps/guide-stoat/src/steps/40-export/SelectionList.tsx
apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
apps/guide-stoat/src/steps/40-export/Stoat.css

<!-- done: 7 findings, files read: 8 -->
