## History rows offer jumps that the scene refuses during mode editing
- where: apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx:16 (HistoryPanel)
- scenario: Commit a Connect session, enter Connect again, then click Start of history. The row offers a jump, but the scene refuses it while the current mode journal is open. Rows should be unavailable while a jump is blocked.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: history row availability ignores the active journal
- confidence: sure

## Drawing an open path increments the Connectors count
- where: apps/guide-stoat/src/steps/29-modes/Modes.tsx:92 (ModesEditor)
- scenario: In Normal mode, use Pen to draw an open path away from the existing shapes and finish it with Enter. The insert factory sets fill to null for an open path, so the status goes from one connector to two even though the new path joins no ports. The readout should count the seeded link and links created by the connector action.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/29-modes/document.ts, apps/guide-stoat/src/steps/29-modes/connect.ts
- size: design
- cause: missing connector identity
- confidence: sure

## Short viewports collapse the history list
- where: apps/guide-stoat/src/steps/29-modes/Modes.css:22 (.modes-history)
- scenario: Open the Modes step in a window where the step receives about 300 CSS pixels of height. The 320-pixel canvas cannot shrink, and the toolbar and status strip also take space. The history list shrinks to zero content height inside the fixed-height flex column. Scrolling the outer step can reveal the overflowing canvas but cannot expose the history rows. The history should retain a usable height.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: line
- cause: zero minimum height in an overfull fixed-height flex column
- confidence: sure

## Files read

apps/guide-stoat/src/steps/29-modes/ActionButton.tsx
apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx
apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx
apps/guide-stoat/src/steps/29-modes/Modes.css
apps/guide-stoat/src/steps/29-modes/Modes.tsx
apps/guide-stoat/src/steps/29-modes/connect.ts
apps/guide-stoat/src/steps/29-modes/document.ts
apps/guide-stoat/src/steps/29-modes/modeDefs.ts
apps/guide-stoat/src/steps/29-modes/ports.ts
apps/guide-stoat/src/steps/29-modes/scope.ts

<!-- done: 3 findings, files read: 10 -->
