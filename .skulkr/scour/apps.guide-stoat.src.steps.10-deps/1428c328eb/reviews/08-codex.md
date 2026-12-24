## Canceling a color drag can undo a separate editor command
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:176 (StartColor)
- scenario: Drag the Start color thumb with the mouse, then use a second touch or pointer to press Add box before releasing the thumb. The scene records the add in the open Color journal. Canceling the drag removes the new box, and completing the drag merges the add into the Color undo entry. The add should have its own undo entry and survive canceling the color edit.
- evidence: read
- severity: medium
- size: design
- cause: scene-wide journal held across slider events
- confidence: sure

## History offers jumps it cannot perform during a color drag
- where: apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx:23 (HistoryPanel)
- scenario: Add a box, then drag the Start color slider and activate Earliest retained state with another pointer. The history row still offers a jump, but scene.jumpToHistoryIndex returns false while the slider journal is open. The history panel should communicate that jumping is temporarily unavailable.
- evidence: read
- severity: low
- size: function
- cause: history controls ignore active journals
- confidence: sure

## Fit page leaves part of the page offscreen in narrow embeds
- where: apps/guide-stoat/src/steps/10-deps/commands.ts:53 (commandsOf)
- scenario: Open Stoat in a 600 px body. StoatBody gives the sidebar 200 px and the seam 5 px, so the stage exposes only 395 px of the 560 px canvas and scrolls horizontally. Fit page still fits to 560 px, leaving the right side of the page offscreen until the user scrolls. Fit page should fit the page into the visible stage.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx, apps/guide-stoat/src/steps/10-deps/Stoat.css
- size: design
- cause: fixed canvas dimensions used for a clipped viewport
- confidence: sure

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
<!-- done: 3 findings, files read: 12 -->
