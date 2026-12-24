## Landscape standard pages lose the legacy paper-size marker
- where: apps/draw/src/saveSvg.ts:24 (documentSvgOf)
- scenario: Resize a page to A4 and turn it landscape, then save it. The Properties panel still identifies it as A4, but the SVG omits wd:paperSize because paperKeyOf only matches portrait dimensions. Readers that rely on that marker lose the paper size even though the page is one of Draw's offered sizes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: portrait-only paper lookup
- confidence: sure

## Filename changes can fail to persist without a notice
- where: apps/draw/src/useDocumentState.ts:27 (useDocumentState)
- scenario: Rename the document while the browser can read its session but rejects a write to the filename record, for example when localStorage is full. The filename changes on screen, but this autosave supplies no onSaved handler and a false result from writeSession produces no notice. Reload restores the old filename.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing filename save result handler
- confidence: sure

## A saved white background can revert to the legacy color after a reload
- where: apps/draw/src/useSessionPersistence.ts:19 (useSessionPersistence)
- scenario: Open a session with a legacy nonwhite background and change it to white before the first migrated scene save. The scene saves white by omitting draw:background. The successful save only then queues retirement of the old color in the IndexedDB record cache. If the tab reloads before that retirement reaches storage, loadInitialDoc treats the missing background as unmigrated and restores the old color even though the new scene was saved.
- evidence: read
- severity: medium
- fix: apps/draw/src/sceneLoading.ts, apps/draw/src/docBackground.ts
- size: design
- cause: white and unmigrated background share the same representation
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
