## Soloing a node on a higher layer can hide the node itself
- where: apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:28 (layerRow)
- scenario: Open a valid scene document in Chapter 11 with a group on the backdrop layer and a box parented to that group on the boxes layer. Alt-click the visible box's checkbox. The panel treats the box as a root of its layer and LayerList hides the group as an unrelated row. The group's hidden flag suppresses its descendants, so the box disappears even though the user asked to show it alone.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
- size: design
- cause: the layer projection drops parent links that visibility solo needs
- confidence: sure

## Canceling a sidebar drag can erase the remembered width
- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:146 (StoatEditor)
- scenario: Set the sidebar to 300 px in a wide window, then narrow the frame until it displays 230 px. Drag it to 210 px and press Escape. ResizeHandle restores the displayed 230 px through onInput, overwriting the stored 300 px. Widen the frame again and the sidebar stays at 230 px even though the drag was canceled.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: resize previews overwrite the remembered width and rollback restores the clamped value
- confidence: sure

## Files read

apps/guide-stoat/src/steps/02-scene/Stoat.tsx
apps/guide-stoat/src/steps/03-view/PageCaption.tsx
apps/guide-stoat/src/steps/03-view/Stoat.css
apps/guide-stoat/src/steps/03-view/Stoat.tsx
apps/guide-stoat/src/steps/03-view/page.ts
apps/guide-stoat/src/steps/04-paint/Stoat.tsx
apps/guide-stoat/src/steps/04-paint/drawBox.ts
apps/guide-stoat/src/steps/05-tree/Stoat.css
apps/guide-stoat/src/steps/05-tree/Stoat.tsx
apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
apps/guide-stoat/src/steps/05-tree/drawBox.ts
apps/guide-stoat/src/steps/05-tree/model.ts
apps/guide-stoat/src/steps/06-ops/Stoat.tsx
apps/guide-stoat/src/steps/06-ops/TreePanel.tsx

<!-- done: 2 findings, files read: 14 -->
