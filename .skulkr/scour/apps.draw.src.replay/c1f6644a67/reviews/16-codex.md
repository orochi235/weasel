## A legacy document background can reappear after the user saves white
- where: apps/draw/src/sceneLoading.ts:44 (loadInitialDoc)
- scenario: Open a migrated drawing whose separate document entry still has a colored background, then set the background to white. White deletes the scene key. If the scene write lands but the tab closes before the separate legacy-field cleanup lands, reload treats the missing key as an old snapshot and applies the previous color.
- evidence: read
- severity: medium
- fix: apps/draw/src/useSessionPersistence.ts, apps/draw/src/docBackground.ts
- size: design
- cause: absent background conflates explicit white and unmigrated state
- confidence: sure

## Playing a recording in Restore mode erases the original drawing's undo history
- where: apps/draw/src/recording/useRecording.ts:23 (useRecording)
- scenario: Draw a shape, then play a recording with the default Restore setting. The baseline adapter captures only scene JSON. Loading the recording clears history in scene.loadState, and loading the original JSON at the end clears it again. The shape returns, but Undo can no longer remove it.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts
- size: design
- cause: replay rollback snapshots the scene without its paired history
- confidence: sure

## A queued filename save can put retired legacy fields back into storage
- where: apps/draw/src/useDocumentState.ts:27 (useDocumentState)
- scenario: On first opening an old drawing, let its scene and document autosaves run against a slow IndexedDB. Rename the drawing while its first filename save is still in flight. If the second debounce fires before the first scene save finishes, docEntry captures the old paper and background fields and the autosave queues that payload. The scene save can then finish and retire those fields before the queued filename save writes them back.
- evidence: read
- severity: low
- fix: apps/draw/src/docPersistence.ts, apps/draw/src/useSessionPersistence.ts, packages/editor/src/useAutosave.ts
- size: design
- cause: legacy fields copied before the queued write owns the record
- confidence: likely

## Filename autosave failures are silent
- where: apps/draw/src/useDocumentState.ts:27 (useDocumentState)
- scenario: Rename a drawing while browser storage refuses writes, for example after reaching its quota. The filename changes in the editor, but writeSession resolves false. This autosave supplies no onSaved handler, so the failed write goes unreported and reopening the app restores the previous name.
- evidence: read
- severity: low
- size: line
- cause: filename autosave omits the save result handler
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

<!-- done: 4 findings, files read: 36 -->
