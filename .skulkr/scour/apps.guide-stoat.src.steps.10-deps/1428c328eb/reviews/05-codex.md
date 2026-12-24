## The sidebar can consume the entire canvas viewport
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:219 (StoatBody)
- scenario: Open the guide embed with a body width of 205 CSS pixels. The sidebar is fixed at 200 pixels and the seam takes the remaining five. The stage can shrink to zero because its min-width is zero, so even its horizontal scroll container gives the user no way to see the canvas. A narrow layout needs to reserve space for the canvas or stack the panels.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.css
- size: function
- cause: sidebar minimum reserves no space for the stage
- confidence: sure

## Zoomed-in boxes can be unreachable because the canvas has no pan bindings
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:54 (FEATURES)
- scenario: Press Zoom in several times. Zoom stays centered, so Start and Done leave the visible canvas. Wheel pan and the hand tool cannot bring them back because SceneCanvas only installs those bindings with the view preset. The stage scrolls over the fixed canvas element and cannot reveal world content outside its viewport.
- evidence: read
- severity: medium
- size: line
- cause: missing view preset
- confidence: sure

## The guide's Paint toolbar snippet has an unclosed Bar.Group
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:160 (StoatEditor)
- scenario: Copy the toolbar excerpt included by Chapter 10 into a toolbar. Its snippet end appears before the Bar.Group closing tag, so the published example cannot be parsed as JSX.
- evidence: read
- severity: low
- size: line
- cause: snippet end marker precedes the closing tag
- confidence: sure

## The color slider's journal can capture unrelated commands
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:174 (StartColor)
- scenario: Preview a color by dragging the slider on a touchscreen, then activate Add box with another input while the slider gesture is still active. Add box writes through scene.batch into the active color journal. Releasing the slider can package the box insertion into the Color entry, and canceling the slider can roll back the box insertion. Add box should keep its own undo entry.
- evidence: read
- severity: medium
- size: design
- cause: slider holds a scene-wide recording journal across input events
- confidence: likely

## Files read
apps/guide-stoat/src/steps/10-deps/ActionButton.tsx
apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx
apps/guide-stoat/src/steps/10-deps/PageCaption.tsx
apps/guide-stoat/src/steps/10-deps/SelectionList.tsx
apps/guide-stoat/src/steps/10-deps/Stoat.css
apps/guide-stoat/src/steps/10-deps/Stoat.tsx
apps/guide-stoat/src/steps/10-deps/TreePanel.tsx
apps/guide-stoat/src/steps/10-deps/commands.ts
apps/guide-stoat/src/steps/10-deps/drawBox.ts
apps/guide-stoat/src/steps/10-deps/edits.ts
apps/guide-stoat/src/steps/10-deps/menus.ts
apps/guide-stoat/src/steps/10-deps/paint.ts
<!-- done: 4 findings, files read: 12 -->
