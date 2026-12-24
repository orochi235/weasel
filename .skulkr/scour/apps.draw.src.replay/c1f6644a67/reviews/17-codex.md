## A recording naming an ambient contribution fails after replacing the drawing
- where: apps/draw/src/useEditorAmbient.ts:74 (useEditorAmbient)
- scenario: Open a recording JSON whose baseline tool is a registered ambient contribution such as draw.pathOverlays. ToolsApi.has accepts ambient ids, but setActive throws for them. baselineOf applies the recording's scene before asking to activate its tool, so Play fails before returning the callback that restores the original drawing. An unavailable active tool should take the existing fallback and leave replay able to restore the drawing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: presence checked instead of activatability
- confidence: sure

## An ambient id stored as the last tool throws during startup
- where: apps/draw/src/useLastTool.ts:22 (useLastTool)
- scenario: Enter draw.pathOverlays into the last-tool preference's text fallback while the tool resolver is unavailable, or carry that id in stored preferences. The preference accepts strings. When the tools arrive, has returns true for the ambient contribution, then setActive throws in the startup effect. Startup should keep the default active tool when the stored id cannot be activated.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: presence checked instead of activatability
- confidence: likely

## A legacy background can be applied to a starter drawing after the old scene is rejected
- where: apps/draw/src/sceneLoading.ts:45 (loadInitialDoc)
- scenario: Reload a legacy session with a yellow background in its separate document settings and an unreadable scene entry. loadInitial falls back to the starter rectangle, docOf falls back to undefined, and loadInitialDoc then applies the old yellow anyway. The starter drawing should receive default document values when the old drawing is rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: legacy fallback runs outside successful scene decoding
- confidence: sure

## Playing a recording in Restore mode discards the original undo and redo stack
- where: apps/draw/src/recording/useRecording.ts:23 (useRecording)
- scenario: Draw a rectangle, undo it, and play a recording with the default Restore setting. Replay loads the baseline through Scene.loadState, which clears history, and the callback at the end loads the original scene snapshot through the same method. The rectangle can no longer be redone even though the original drawing is back.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts
- size: design
- cause: replay restoration snapshots scene content without session history
- confidence: sure

## Autosave can leave a temporary replay drawing as the saved session
- where: apps/draw/src/useSessionPersistence.ts:14 (useSessionPersistence)
- scenario: Begin a realtime replay with Restore selected, then reload the tab during a pause in the recording. The loaded replay baseline and replay edits schedule ordinary session saves. A pause over 300 ms lets those saves land, and pagehide can flush a pending one as well. On reload Draw opens the temporary recording state instead of the original document. Restore playback should preserve the original saved session until it finishes.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/recording/baseline.ts, apps/draw/src/App.tsx
- size: design
- cause: temporary replay writes share the persistent live scene
- confidence: sure

## Saving a document named only .svg downloads a file with no basename
- where: apps/draw/src/saveSvg.ts:16 (baseName)
- scenario: Set the document filename to .svg and save it. The fallback runs before stripping the suffix, producing a download named .svg. The page export test already establishes that this same document name should fall back to untitled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-name fallback precedes extension stripping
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
