## A disabled paired cell offers a reset that does nothing
- where: packages/labkit/src/controls/panelNode.tsx:238 (pairedRow)
- scenario: Pair adjacent X and Y numeric leaves, change X, and turn off X through its enable condition while Y stays enabled. X's reset button still accepts focus and presses because the shared row is enabled, but the reset planner skips disabled X, so the button does nothing.
- evidence: read
- severity: low
- size: line
- cause: per-cell disabled state omitted from reset
- confidence: sure

## Lifting a control into a heading removes its reset
- where: packages/labkit/src/controls/panelHeadings.tsx:49 (liftedControl)
- scenario: Mark a boolean with default false as a group heading control and turn it on. Its ordinary row would offer Reset, but the heading renders only the input and error, and the ordinary row is removed.
- evidence: read
- severity: low
- size: function
- cause: lifted control drops leaf reset
- confidence: sure

## A resettable tab has no group reset
- where: packages/labkit/src/controls/panelRows.tsx:132 (panelRows)
- scenario: Declare a resettable group as a tab and edit two of its settings. The tab renderer calls the group's body directly, so no group reset is offered to restore both settings together.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx, packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: tab rendering bypasses group actions
- confidence: sure

## Resetting an object-valued leaf can leave it pinned
- where: packages/labkit/src/controls/panelAuto.ts:73 (usePanelWrites)
- scenario: In a standalone ControlPanel, give an f.object leaf an auto resolver and initial(AUTO), pin it, then reset the leaf itself. The reset passes a bare AUTO at the leaf path, but applyConfigWrite treats the stored record as a group and leaves the auto set unchanged. The leaf should return to auto.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts, packages/labkit/src/controls/panelAuto.ts
- size: design
- cause: value shape used to distinguish group paths from leaf paths
- confidence: sure

## Hiding a leading tab can remount the strip across a hidden row
- where: packages/labkit/src/controls/panelPaths.ts:56 (tabRunKey)
- scenario: Render tabs A, B and C, with a hidden ordinary row between A and B. Pick C, then hide A. The visible tab walk skips the hidden row and produces the same continuing strip, but its key changes from A to B because the key walk stops at the hidden row. GroupTabs remounts and picks B.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelPaths.ts, packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: strip identity and strip membership use different visibility rules
- confidence: sure

## Two empty paired-cell errors produce an invalid row
- where: packages/labkit/src/controls/rows.tsx:36 (pairError)
- scenario: Supply errors={{ x: false, y: false }} for paired X and Y, as a caller can do with conditional React messages. Each value alone means no error to PropertyRow, but the pair combines them into a nonempty array of fragments, producing invalid styling and an effectively blank alert.
- evidence: read
- severity: low
- size: line
- cause: error aggregation filters only nullish values
- confidence: sure

## Group reset disappears when a differently named group merges into a section
- where: packages/labkit/src/controls/panelNode.tsx:151 (mergedResets)
- scenario: Put a resettable fragment group named Grid in a section named View, then change a leaf inside Grid. Its rows merge into View, but its reset is omitted because Grid differs from the heading label, even though the section is the available heading for those merged rows.
- evidence: read
- severity: low
- size: line
- cause: reset collection applies a narrower rule than heading suppression
- confidence: sure

## Canceling a live draft leaves an already pinned value changed
- where: packages/labkit/src/controls/panelAuto.ts:92 (draftPinning)
- scenario: Use a standalone ControlPanel whose draftConfig updates the same config the panel reads, as in ControlPanel.autoDraftsEnd.test.tsx. Start a live edit on a pinned numeric input at 3, type 7, then press Escape. The panel only snapshots drafts that began in auto, so cancelDraft leaves the owner's config at 7 instead of restoring 3.
- evidence: read
- severity: medium
- size: function
- cause: draft snapshots restricted to auto paths
- confidence: sure

## Files read

packages/labkit/src/controls/matrixTarget.ts
packages/labkit/src/controls/panelAuto.ts
packages/labkit/src/controls/panelHeadings.tsx
packages/labkit/src/controls/panelNode.tsx
packages/labkit/src/controls/panelPaths.ts
packages/labkit/src/controls/panelRows.tsx
packages/labkit/src/controls/rowAuto.ts
packages/labkit/src/controls/rows.tsx

<!-- done: 8 findings, files read: 8 -->
