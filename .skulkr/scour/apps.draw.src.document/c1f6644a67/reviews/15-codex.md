## A long target name pushes mode controls beyond the workspace
- where: apps/draw/src/modality/chrome/ModeBreadcrumb.module.css:20 (ModeBreadcrumb)
- scenario: Enter text edit on an unlabeled text node containing a long unbroken URL. useModeTargetLabel supplies the entire text to the breadcrumb, and the label flex item keeps its automatic min-content width. On a narrow workspace it pushes Exit beyond the right edge. The target label should fit the space left by the controls.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbounded flex label
- confidence: sure

## Enter skips editable shapes that store their geometry in the pose
- where: apps/draw/src/modality/useCanvasModes.ts:31 (pathToEdit)
- scenario: Select a plain rectangular mark drawn by the rectangle fallback painter, with a rect pose and no data.path. Core's classifyPathStorage supplies the four anchors and the Edit path anchors action accepts the mark. Enter leaves normal mode active because pathToEdit requires data.path. The keyboard route should accept the same editable mark.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard route checks only explicit path data
- confidence: sure

## Preferences offers collapse for surfaces that do not collapse
- where: apps/draw/src/drawPrefsDialog.tsx:102 (SurfacesEditor)
- scenario: Open Preferences with Arrange shown as its default Toolbar and check Collapsed. The cell reports a collapsed toolbar, but SchemaBar never consumes the flag. SchemaMenu ignores it too. Alt-click in that column also changes saved panel collapse flags for rows currently shown as toolbars and menus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: collapse eligibility checks asset presence instead of active surface
- confidence: sure

## Hot updates retain obsolete text painter registrations
- where: apps/draw/src/drawDocument.ts:63 (module initialization)
- scenario: Edit this module during a Vite hot update handled by an importing React refresh boundary. Re-evaluation registers TEXT_PAINTER again, and the old registration has no disposer attached to the module. The shared registry appends another entry even for the same object, so repeated updates accumulate registrations. If a hot update replaces the painter object while keeping its id, the stale registration can instead cause an extension conflict.
- evidence: read
- severity: low
- fix:
- size: line
- cause: module registration has no hot disposal
- confidence: likely

## Files read

apps/draw/src/documentUnits.ts
apps/draw/src/drawDocument.ts
apps/draw/src/drawFeatures.ts
apps/draw/src/drawPrefsDialog.tsx
apps/draw/src/exportPage.ts
apps/draw/src/fileCommands.ts
apps/draw/src/fileNotices.ts
apps/draw/src/firstRunNotice.ts
apps/draw/src/icons.gen.ts
apps/draw/src/icons.table.ts
apps/draw/src/main.tsx
apps/draw/src/menuBar.ts
apps/draw/src/menus.ts
apps/draw/src/modality/chrome/ModeBreadcrumb.module.css
apps/draw/src/modality/chrome/ModeBreadcrumb.tsx
apps/draw/src/modality/chrome/ModeStatusIndicator.tsx
apps/draw/src/modality/enteredGroup.ts
apps/draw/src/modality/modeScope.ts
apps/draw/src/modality/shortcuts.ts
apps/draw/src/modality/useCanvasModes.ts
apps/draw/src/modality/useModality.ts
apps/draw/src/newShapePaint.ts
apps/draw/src/nodeKinds.ts
apps/draw/src/opacityScrub/OpacityHud.module.css
apps/draw/src/opacityScrub/OpacityHud.tsx

<!-- done: 4 findings, files read: 25 -->
