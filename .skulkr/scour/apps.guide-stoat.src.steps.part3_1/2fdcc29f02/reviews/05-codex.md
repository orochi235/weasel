## Resizing an opening box leaves its label at the old center
- where: apps/guide-stoat/src/steps/22-editing/Stoat.tsx:92 (label)
- scenario: Select Start and drag its right resize handle outward. The box grows but the label still occupies its original 120-by-80 frame, leaving the text left of the new center. The label is supposed to fill and center within the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/drawBox.ts, apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
- size: design
- cause: fixed label dimensions independent of the parent pose
- confidence: sure

## Scrolling the lab during a box drag shifts the drop position
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)
- scenario: Drag a box in a scrollable lab or guide viewport, scroll the viewport while holding the pointer, then move and release it. The box is displaced from the pointer by the scroll delta at 100% zoom. The drag subtracts the surface origin captured at pointer-down from subsequent client coordinates even though scrolling has moved the surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached client-space surface origin
- confidence: sure

## The panel-width preference accepts widths the sidebar can never use
- where: apps/guide-stoat/src/steps/22-editing/prefs.ts:25 (STOAT_PREFS)
- scenario: In a wide frame, set Panels → Width to 200 and then 230. Both values are accepted and saved, but the sidebar stays at least 240 pixels wide even with ample room. The width field should agree with the seam and sidebar on the minimum imposed by the overview.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/22-editing/Stoat.tsx, apps/guide-stoat/src/steps/21-surfaces/sideFit.ts
- size: design
- cause: preference bounds omit the overview width and sidebar chrome
- confidence: sure

## Connect mode draws and accepts ports on hidden shapes
- where: apps/guide-stoat/src/steps/29-modes/ports.ts:30 (shapesOf)
- scenario: Use the chapter's port helpers with a filled path created through the documented pathNode placement option `hidden: true`, or hide a filled path's parent. The shape disappears, but Connect mode still paints its port dots and can complete a drag against one. Both the decoration and drag hit test should omit ports belonging to hidden shapes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: render-order enumeration without effective visibility filtering
- confidence: sure

## Files read

apps/guide-stoat/src/steps/22-editing/Stoat.tsx
apps/guide-stoat/src/steps/22-editing/StylePanel.tsx
apps/guide-stoat/src/steps/22-editing/connect.ts
apps/guide-stoat/src/steps/22-editing/menus.ts
apps/guide-stoat/src/steps/22-editing/prefs.ts
apps/guide-stoat/src/steps/22-editing/preset.ts
apps/guide-stoat/src/steps/24-paths/PathReadout.tsx
apps/guide-stoat/src/steps/24-paths/Paths.css
apps/guide-stoat/src/steps/24-paths/Paths.tsx
apps/guide-stoat/src/steps/24-paths/document.ts
apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx
apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx
apps/guide-stoat/src/steps/29-modes/Modes.css
apps/guide-stoat/src/steps/29-modes/Modes.tsx
apps/guide-stoat/src/steps/29-modes/connect.ts
apps/guide-stoat/src/steps/29-modes/document.ts
apps/guide-stoat/src/steps/29-modes/modeDefs.ts
apps/guide-stoat/src/steps/29-modes/ports.ts
apps/guide-stoat/src/steps/29-modes/scope.ts
apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.css
<!-- done: 4 findings, files read: 21 -->
