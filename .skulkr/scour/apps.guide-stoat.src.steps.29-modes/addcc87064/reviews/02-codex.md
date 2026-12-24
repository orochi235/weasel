## Drawing with Pencil increments the connector count
- where: apps/guide-stoat/src/steps/29-modes/Modes.tsx:92 (ModesEditor)
- scenario: In Normal mode, choose Pencil and draw a freehand stroke. Pencil creates an unfilled path, so the Connectors readout increments even though no ports were joined. The count should track the initial link and paths created by the connector action.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/29-modes/document.ts, apps/guide-stoat/src/steps/29-modes/connect.ts
- size: design
- cause: absent fill used as connector identity
- confidence: sure

## History rows offer jumps that the scene refuses during a mode session
- where: apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx:16 (HistoryPanel)
- scenario: Commit a Connect session, enter Connect again, then click Start of history. The row remains actionable but the scene refuses jumpToHistoryIndex while a journal is open, so the requested jump silently does nothing. The history list should communicate that jumps are unavailable during the session.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/29-modes/Modes.tsx, packages/ui/src/components/HistoryList/HistoryList.tsx
- size: design
- cause: journal availability omitted from history controls
- confidence: sure

## The Allows readout omits navigation in Connect and Path Edit
- where: apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx:15 (allowsText)
- scenario: Enter Connect. The readout lists only stoat:link.create, while the Hand tool remains enabled and can pan the view. The mode matcher adds the implicit *.navigate pattern to the configured allowlist, so the readout should include that permission or label the list as the explicitly configured capabilities.
- evidence: read
- severity: low
- size: function
- cause: configured allowlist displayed as effective permission
- confidence: sure

## Short viewports collapse the history list to zero height
- where: apps/guide-stoat/src/steps/29-modes/Modes.css:22 (.modes-history)
- scenario: Open chapter 29 in a viewport shorter than the fixed 320px canvas plus the toolbar, palette and status strip. The height-constrained column gives the scrolling history list zero remaining height. The surrounding chapter container can scroll to the bottom of the demo, but there is still no visible history row to use.
- evidence: read
- severity: medium
- size: line
- cause: zero minimum height in a fixed-height column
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

<!-- done: 4 findings, files read: 10 -->
