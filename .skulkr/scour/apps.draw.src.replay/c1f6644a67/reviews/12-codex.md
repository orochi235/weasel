## Canceling Simplify leaves Sand's tolerance changed
- where: apps/draw/src/ui/PathCommands/PathCommands.tsx:53 (SimplifySlider)
- scenario: Drag Simplify tolerance from 1 to 3 and press Escape. The action cancels its path preview, but the preview already wrote 3 to Sand's persisted tool option. The slider and next Sand stroke should still use 1.
- evidence: read
- severity: medium
- size: function
- cause: preview writes the committed preference
- confidence: sure

## Canceling Offset leaves the canceled distance on the slider
- where: apps/draw/src/ui/PathCommands/PathCommands.tsx:76 (OffsetSlider)
- scenario: Drag Offset away from its initial distance and press Escape. The action cancels the geometry preview, but clearing the transient slider edit reveals the last preview distance because onInput also wrote it into the base state. The thumb should return to its starting distance.
- evidence: read
- severity: medium
- size: function
- cause: preview overwrites the slider's base value
- confidence: sure

## Playback with Restore clears the original undo stack
- where: apps/draw/src/recording/useRecording.ts:23 (useRecording)
- scenario: Draw a rectangle, then play a recording with After Play set to Restore. The replay baseline and the final restore both use loadState, which clears history. The rectangle comes back but the edit that created it can no longer be undone.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts
- size: design
- cause: baseline captures scene JSON without history
- confidence: sure

## Autosave can replace the saved session with an in-progress replay
- where: apps/draw/src/useSessionPersistence.ts:14 (useSessionPersistence)
- scenario: Start a long recording playback with After Play set to Restore, then reload the tab before playback ends. The same scene is used for replay and autosave, so the replay baseline and edits are eligible to be written after 300 ms and on page hide. A reload can reopen the replay's drawing even though Restore was selected.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/recording/baseline.ts
- size: design
- cause: autosave observes temporary replay state
- confidence: likely

## Selecting an ambient contribution ID as the startup tool throws
- where: apps/draw/src/useLastTool.ts:22 (useLastTool)
- scenario: While the tools resolver is unavailable, the startup tool preference is editable as text through RegistrySelect. Save the ID draw.pathOverlays. On the next startup, tools.has accepts that registered ambient contribution, then setActive throws because it only accepts IDs in the selectable registry. An unavailable startup tool should leave the default active.
- evidence: read
- severity: low
- size: line
- cause: presence check includes ambient contributions
- confidence: likely

## Files read

apps/draw/src/recording/useRecording.ts
apps/draw/src/registry/RegistrySelect.tsx
apps/draw/src/registry/toolEnumSource.ts
apps/draw/src/registry/types.ts
apps/draw/src/saveSvg.ts
apps/draw/src/sceneLoading.ts
apps/draw/src/sessionRecords.ts
apps/draw/src/sidebarPanels.tsx
apps/draw/src/svgLegacy.ts
apps/draw/src/svgOpenOrder.ts
apps/draw/src/testIcons.ts
apps/draw/src/testScenes.ts
apps/draw/src/theme.ts
apps/draw/src/toolOptions.ts
apps/draw/src/ui/Fillet/Fillet.module.css
apps/draw/src/ui/Fillet/Fillet.tsx
apps/draw/src/ui/Fillet/index.ts
apps/draw/src/ui/LastOperation/LastOperation.module.css
apps/draw/src/ui/LastOperation/LastOperation.tsx
apps/draw/src/ui/LastOperation/index.ts
apps/draw/src/ui/PathCommands/PathCommands.module.css
apps/draw/src/ui/PathCommands/PathCommands.tsx
apps/draw/src/ui/PathCommands/index.ts
apps/draw/src/useDocumentState.ts
apps/draw/src/useEditorAmbient.ts
apps/draw/src/useGrid.ts
apps/draw/src/useLastTool.ts
apps/draw/src/usePathOverlays.ts
apps/draw/src/usePickColor.ts
apps/draw/src/useRightSidebarWidth.ts
apps/draw/src/useRulers.ts
apps/draw/src/useSessionPersistence.ts
apps/draw/src/useSpacingHints.ts
apps/draw/src/useSymmetry.ts
apps/draw/src/useTextEditSession.ts
apps/draw/src/useViewBounds.ts

<!-- done: 5 findings, files read: 36 -->
