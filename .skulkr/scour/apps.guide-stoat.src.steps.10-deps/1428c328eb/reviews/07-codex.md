## Panning the caption past the canvas creates scrollable space beyond the drawing
- where: apps/guide-stoat/src/steps/10-deps/Stoat.css:29 (.stoat-stage)
- scenario: Zoom in and pan until the page's upper-left corner moves past the canvas's right or bottom edge. The transformed absolute caption extends the stage's scrollable area, so the user can scroll past the canvas to blank space and the caption. The caption should be clipped at the drawing edge while the stage still permits horizontal scrolling of the fixed-width canvas on narrow screens.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: function
- cause: caption and canvas share the outer scroll container
- confidence: likely

## The color slider can absorb unrelated edits into its undo entry
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:175 (StartColor)
- scenario: Drag the color slider far enough to preview a new color, keep the pointer down, and use another input to activate Add box. The scene journal is still active, so Add box lands in the color journal. Releasing the slider combines both edits under Color, and canceling the slider can remove the added box. The slider's journal should contain only its color previews.
- evidence: read
- severity: medium
- size: function
- cause: scene-wide journal kept active between slider events
- confidence: sure

## Activating a locked or hidden box row clears the current selection
- where: apps/guide-stoat/src/steps/10-deps/SelectionList.tsx:40 (SelectionList)
- scenario: Lock Work in Paint order, then select Start and click Work in Boxes. Work still appears as an actionable row. The click replaces the selection with Work, and the scene filters that locked ID out, leaving nothing selected. A row whose node cannot be selected should preserve the current selection and show that it is unavailable.
- evidence: read
- severity: medium
- size: function
- cause: selection rows ignore effective visibility and lock state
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
