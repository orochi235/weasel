## Text style history grows without a limit
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:40 (useStyleHistory)
- scenario: Keep the specimen mounted and repeatedly toggle Bold or Italic. Each toggle retains another snapshot and copies the entire increasingly long past array. A bounded undo history would keep memory and per-toggle work bounded across a long session.
- evidence: read
- severity: low
- size: line
- cause: unbounded undo stack
- confidence: sure

## Callout stays open when Escape is pressed from its trigger
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:28 (OverlaysAndFeedback)
- scenario: Tab to Callout and press Enter, then press Escape while focus is still on the trigger. The non-modal Callout leaves focus on the trigger and handles Escape inside the popover, so this Escape never reaches its dismissal handler. Activating the trigger again also leaves it open because the handler always sets true.
- evidence: read
- severity: medium
- size: function
- cause: open-only trigger and dismissal scoped to popover
- confidence: sure

## Resize demo advertises widths its box clips
- where: packages/labkit/src/specimen/ToolChrome.tsx:93 (ToolChrome)
- scenario: Open the specimen in a 200px-wide host. Use the Resize separator to increase the pane to 220px. The pane cannot shrink, and the demo box hides overflow, so the separator reports 220px while part of the pane is clipped and the content area collapses. The resize range should fit the space available to the panes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: fixed maximum independent of available width
- confidence: sure

## Undo and Redo lose track of the saved revision
- where: packages/labkit/src/specimen/LabChrome.tsx:55 (useTrialEdits)
- scenario: Save the initial one-edit document, Undo, then Redo. The document returns to the revision just saved, but the bar shows “unsaved” and enables Save. Both navigation actions clear the saved flag even when they revisit the saved revision.
- evidence: read
- severity: low
- size: function
- cause: saved flag detached from history position
- confidence: sure

## Focus handoff fails inside a shadow root
- where: packages/labkit/src/specimen/focusHandoff.ts:22 (useFocusHandoff)
- scenario: Mount Specimen inside a shadow root, Tab to the running job's Cancel button, and activate it with the keyboard. The document's active element is the shadow host, so the job box fails the containment check. Cancel unmounts and Start job appears without receiving focus. The same check breaks Hide and Show in the sidebar.
- evidence: read
- severity: low
- size: line
- cause: focus lookup uses the document instead of the control's root
- confidence: sure

## Files read

packages/labkit/src/specimen/ButtonsAndToggles.tsx
packages/labkit/src/specimen/Cell.tsx
packages/labkit/src/specimen/Dot.tsx
packages/labkit/src/specimen/EditorsAndPlots.tsx
packages/labkit/src/specimen/FieldsAndPickers.tsx
packages/labkit/src/specimen/LabChrome.tsx
packages/labkit/src/specimen/ListsAndData.tsx
packages/labkit/src/specimen/OverlaysAndFeedback.tsx
packages/labkit/src/specimen/PanelsAndRows.tsx
packages/labkit/src/specimen/PrefsCell.tsx
packages/labkit/src/specimen/Section.tsx
packages/labkit/src/specimen/ShapePanelCell.tsx
packages/labkit/src/specimen/SliderCells.tsx
packages/labkit/src/specimen/Specimen.less
packages/labkit/src/specimen/Specimen.stories.tsx
packages/labkit/src/specimen/Specimen.tsx
packages/labkit/src/specimen/ToolChrome.tsx
packages/labkit/src/specimen/alignItems.tsx
packages/labkit/src/specimen/focusHandoff.ts

<!-- done: 5 findings, files read: 19 -->
