## Clicking an unavailable box clears a valid selection
- where: apps/guide-stoat/src/steps/23-containers/SelectionList.tsx:72 (SelectionList)
- scenario: Hide or lock one box in Paint order, select a different box, then click the unavailable box's still-active Boxes row. The click replaces the selection with that ID, and scene normalization drops it, leaving nothing selected. An unavailable row should suppress activation and preserve the existing selection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: list activation ignores effective visibility and locking
- confidence: sure

## Canceling a color drag can replace a custom fill with blue
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Give Start a gradient in Style, drag the Start's color thumb, then press Escape. The slider captured index zero as its starting value and sends that index back through onInput on rollback. The original gradient is replaced by the first palette color instead of being restored. Cancellation also bypasses the history seal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slider rollback preserves a palette index instead of the original paint
- confidence: sure

## The color slider remains actionable after Start is deleted
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:211 (StoatEditor)
- scenario: Delete Start with the toolbar, then drag its color slider or step it with the keyboard. The control still presents a blue value and accepts input, but setBoxColor returns without editing anything, and the thumb falls back to blue. The control should be unavailable when its target is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absent target shares the out-of-palette fallback
- confidence: sure

## The overview lets users shrink boxes past the main canvas minimum
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:269 (StoatEditor)
- scenario: Select a box and resize it from a corner in the Overview. That editable canvas writes into the same scene but omits DRAG_OPTIONS, so the box can become smaller than the 60 by 40 minimum enforced when dragging the same corner in the main canvas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize behavior supplied to only one of two editors
- confidence: sure

## Dragging the color slider for a locked Start throws
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)
- scenario: Lock Start or its page in Paint order and move Start's color slider. The slider calls setBoxColor, which calls scene.update on the locked box and hits the scene's throwing lock guard. The slider should refuse the edit while Start is effectively locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: direct slider write omits the effective lock check
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:109 (StoatEditor)
- scenario: Turn off a page's visibility in Paint order. Its boxes disappear, but the page remains a white rectangle in both canvases and retains its caption on the main canvas. The page checkbox should affect the rendered sheet and its caption as well as the page's content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paper layer and captions consume page placement without visibility
- confidence: sure

## Short windows collapse the dispatch log to zero height
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:94 (stoat-dispatches)
- scenario: Use a short browser window, or narrow it enough that the toolbar wraps and leaves the main column less height than the fixed canvas and tool palette consume. Run a command. The log is the flexible child with a zero minimum and collapses to zero, so scrolling the outer step cannot reveal the records. The log needs reachable space when the controls and canvas exceed the available height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero minimum log height under a fixed canvas
- confidence: sure

## Files read

apps/guide-stoat/src/steps/23-containers/ActionButton.tsx
apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx
apps/guide-stoat/src/steps/23-containers/GridField.tsx
apps/guide-stoat/src/steps/23-containers/HistoryPanel.tsx
apps/guide-stoat/src/steps/23-containers/PageCaption.tsx
apps/guide-stoat/src/steps/23-containers/Preferences.tsx
apps/guide-stoat/src/steps/23-containers/SelectionList.tsx
apps/guide-stoat/src/steps/23-containers/Stoat.css
apps/guide-stoat/src/steps/23-containers/Stoat.tsx
apps/guide-stoat/src/steps/23-containers/StylePanel.tsx
apps/guide-stoat/src/steps/23-containers/TreePanel.tsx

<!-- done: 7 findings, files read: 12 -->
