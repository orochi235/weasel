## The connector count increases when the Pen draws an open path
- where: apps/guide-stoat/src/steps/29-modes/Modes.tsx:92 (ModesEditor)
- scenario: In Normal mode, use the Pen to finish an open path. The polygon insert factory sets its fill to null, so the readout counts it as a second connector even though no ports were joined. The initial connector and paths made by the connector action need an identity independent of paint.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/29-modes/document.ts, apps/guide-stoat/src/steps/29-modes/connect.ts
- size: design
- cause: absence of fill doubles as connector identity
- confidence: sure

## History rows offer jumps that the scene refuses during a mode session
- where: apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx:16 (HistoryPanel)
- scenario: Commit a Connect session, enter Connect again, then activate Start of history. The row still offers a jump, but the scene refuses to jump while the new journal is open. The list should expose those rows as unavailable until the session ends.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/29-modes/Modes.tsx, packages/ui/src/components/HistoryList/HistoryList.tsx
- size: function
- cause: history navigation ignores the active journal
- confidence: sure

## A selected group can enter Path Edit without a path
- where: apps/guide-stoat/src/steps/29-modes/modeDefs.ts:41 (entryTargetFor)
- scenario: Select the two starting shapes and group them with Mod+G. The group action selects the new structural group, whose data has no path. Press Enter or click Enter Path Edit. The target resolver accepts the single group ID and enters the mode without a path to edit. The entry action should be unavailable for that selection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/29-modes/Modes.tsx
- size: function
- cause: target selection checks count without checking editability
- confidence: sure

## The Allows readout omits navigation in Connect and Path Edit
- where: apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx:14 (allowsText)
- scenario: Enter Connect. The strip says Allows: stoat:link.create, while the Hand tool remains available and pans the view. The registry implicitly allows every navigate capability. The strip should include that allowance or label the list as the explicitly declared capabilities.
- evidence: read
- severity: low
- size: line
- cause: status formats declared patterns as effective permissions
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
