## The history list offers jumps that it silently refuses during a color edit
- where: apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx:23 (HistoryPanel)
- scenario: Make an edit, then hold a touch drag on Start's color slider after changing the color. Tap an older history row with another finger while the color journal is open. The row still offers a jump, but scene.jumpToHistoryIndex returns false for every target while a journal is active and the handler discards that result. The rows should communicate that jumping is unavailable during the preview or resolve the preview before jumping.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: function
- cause: jump availability ignores the active journal
- confidence: sure

## Activating a hidden or locked box clears the current selection
- where: apps/guide-stoat/src/steps/10-deps/SelectionList.tsx:40 (SelectionList)
- scenario: Lock Work in Paint order, select Start, then click Work in Boxes. Work still looks and acts like a selectable row. The click policy replaces Start with Work, and the scene then filters out Work, leaving nothing selected. Activating an unavailable row should preserve Start and expose the row's unavailable state.
- evidence: read
- severity: medium
- size: function
- cause: unavailable rows enter the replacement selection policy
- confidence: sure

## The color slider can cancel an unrelated Paint command
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:174 (StartColor)
- scenario: Select Work and hold a touch drag on Start's color slider after changing Start's fill. Use another finger to invoke Paint on Work while that journal is active. Paint's scene batch joins the color journal, so canceling the slider also takes back Work's fill, and committing the slider instead folds both edits into the Color entry. Paint should remain an independent edit or be unavailable while the preview owns the journal.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/paint.ts
- size: design
- cause: a scene-wide journal owns unrelated edits
- confidence: sure

## The color slider changes its value scale during a drag
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:190 (StartColor)
- scenario: Run Recolor once so Start inherits Done's gradient. Drag the slider away from the outside-palette position. As soon as the preview writes a palette color, the rendered minimum changes from -1 to 0. The same palette index now occupies a different position on the track, while the slider's drag was opened with the previous scale. The track should keep the same mapping through the edit.
- evidence: read
- severity: low
- size: function
- cause: previewed value controls the drag domain
- confidence: sure

## The sidebar seam moves against the pointer in RTL
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:244 (StoatBody)
- scenario: Open the editor in an RTL document with enough width to resize the sidebar. The flex row puts the sidebar to the left of the seam. Drag left and the hard-coded invert increases the sidebar width, shifting the seam right. Resize should follow the physical movement of the seam in either direction.
- evidence: read
- severity: low
- size: function
- cause: fixed resize sign on a direction-dependent layout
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
<!-- done: 5 findings, files read: 12 -->
