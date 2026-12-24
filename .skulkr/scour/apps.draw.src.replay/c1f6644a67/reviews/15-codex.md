## Autosave can replace the session with a temporary replay drawing
- where: apps/draw/src/useSessionPersistence.ts:14 (useSessionPersistence)
- scenario: With “Put my drawing back” enabled, play a recording with a several-second pause. Installing the replay baseline changes the live scene and schedules a save after 300 ms. Close or reload the tab during the pause and the next session opens the recording’s drawing in place of the one the user expected to keep.
- evidence: read
- severity: high
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/recording/baseline.ts
- size: design
- cause: temporary replay state is written to the normal session slot
- confidence: sure

## A replay that names an ambient contribution throws after replacing the drawing
- where: apps/draw/src/useEditorAmbient.ts:74 (useEditorAmbient)
- scenario: Open a replay whose baseline names a canvas contribution such as replay.recording as its tool. The recorded baseline tool is a string. ToolsApi.has accepts ambient IDs, but setActive throws for them. The baseline has already loaded the replay scene by then, and the replay session has no restoration callback because restore threw before returning it. Unsupported tool IDs should leave tool activation alone.
- evidence: read
- severity: medium
- size: line
- cause: registry membership check includes non-activatable contributions
- confidence: sure

## A rejected filename save is silent
- where: apps/draw/src/useDocumentState.ts:27 (useDocumentState)
- scenario: Rename the drawing in Properties with browser storage unavailable. The filename stays changed in the UI, but writeSession can resolve false and this autosave supplies no onSaved callback to handle it. Reloading brings back the previous filename or the default without any notice that the rename failed to persist.
- evidence: read
- severity: low
- size: function
- cause: unhandled unsuccessful autosave result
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

<!-- done: 3 findings, files read: 36 -->
