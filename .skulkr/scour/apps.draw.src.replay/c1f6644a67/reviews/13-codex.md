## An extension-only filename downloads with an empty stem
- where: apps/draw/src/saveSvg.ts:16 (baseName)
- scenario: Set the editable File name to ".svg" or " .SVG " and save. Trimming leaves a truthy value, then stripping the extension empties the stem, so the download is named ".svg" instead of falling back to "untitled.svg" as it does for an empty name.
- evidence: read
- severity: low
- fix: apps/draw/src/saveSvg.ts
- size: line
- cause: fallback precedes extension removal
- confidence: sure

## A rejected saved scene can still color the starter drawing
- where: apps/draw/src/sceneLoading.ts:45 (loadInitialDoc)
- scenario: Reload with an unreadable older scene and a valid legacy document record holding a blue background. loadInitial falls back to the Welcome drawing and docOf rejects the scene, but loadInitialDoc treats that rejection like a successful scene with no background and colors the starter drawing blue. The loader's documented rejection behavior is to leave the starter free of the rejected drawing's settings.
- evidence: read
- severity: low
- fix: apps/draw/src/sceneLoading.ts
- size: function
- cause: missing document values and failed scene validation share a fallback
- confidence: sure

## History rows offer jumps that the scene refuses during a mode transaction
- where: apps/draw/src/sidebarPanels.tsx:49 (HistoryEntries)
- scenario: Make an undoable change, enter Free Transform to open a strict mode journal, and pick Initial in the History panel. The row remains actionable, but jumpToHistoryIndex returns false while a journal is open and the panel silently leaves the history position unchanged. The panel should show that those jumps are unavailable while the transaction is open.
- evidence: read
- severity: medium
- fix: apps/draw/src/sidebarPanels.tsx, packages/ui/src/components/HistoryList
- size: function
- cause: unconditional history jump controls ignore the open journal
- confidence: sure

## A saved drawing with a failed undo write is reported as a successful session save
- where: apps/draw/src/useSessionPersistence.ts:18 (useSessionPersistence)
- scenario: On IndexedDB the scene write succeeds, but writing its undo entry fails. The editor helper removes the failed dependent and returns true because its boolean covers only the primary scene. The draw hook reports success through reportSessionSave, even though reloading loses the undo stack that the session hook is meant to keep.
- evidence: read
- severity: medium
- fix: apps/draw/src/useSessionPersistence.ts, packages/editor/src/useSessionPersistence.ts, packages/editor/src/sessionStore.ts
- size: design
- cause: the report uses a primary-only result for a two-entry save
- confidence: sure

## Playback omits the editing mode that gives recorded gestures their meaning
- where: apps/draw/src/useEditorAmbient.ts:67 (useEditorAmbient)
- scenario: Enter Path Edit on a shape, then start recording and drag an anchor. Exit to Normal before playing the recording. The recording integration snapshots the scene, view and anchors tool id, but supplies no mode or target. Playback can set the anchors tool id while the machine stays in Normal, where the anchor-edit capability is excluded, so the recorded drag cannot reproduce its anchor edit.
- evidence: read
- severity: medium
- fix: apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts, apps/draw/src/recording/baseline.ts
- size: design
- cause: replay snapshots the active tool without mode context
- confidence: sure

## Filename autosave failures leave users with an apparently saved name
- where: apps/draw/src/useDocumentState.ts:27 (useDocumentState)
- scenario: Rename the drawing in Properties while browser storage is refusing writes, then reload. The filename remains updated for the current editor, but its independently saved record fails and reload restores the old name. This autosave installs no callback, so a failed primary write returning false produces no notice, even if the scene save succeeded and cleared the existing session notice.
- evidence: read
- severity: low
- fix: apps/draw/src/useDocumentState.ts, apps/draw/src/fileNotices.ts
- size: function
- cause: metadata autosave discards the save result
- confidence: sure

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

<!-- done: 6 findings, files read: 36 -->
