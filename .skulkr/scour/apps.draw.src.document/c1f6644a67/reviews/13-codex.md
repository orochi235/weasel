## A long breadcrumb label can push mode controls outside the workspace
- where: apps/draw/src/modality/chrome/ModeBreadcrumb.module.css:21 (label)
- scenario: Give a group a long unbroken name such as a pasted URL, then enter it in a narrow workspace → the flex label keeps its min-content width and the workspace clips the Exit button. The label should yield space so the mode controls stay available.
- evidence: read
- severity: medium
- size: line
- cause: unconstrained flex label
- confidence: sure

## Preferences offers a collapse control for surfaces that cannot collapse
- where: apps/draw/src/drawPrefsDialog.tsx:102 (SurfacesEditor)
- scenario: Leave Constraints on its default Menu surface and check Collapsed → the checkbox changes and the menu keeps rendering and operating exactly as before. Only SchemaPanel consumes this flag. The control should identify that it applies to the panel or be unavailable for the current surface.
- evidence: read
- severity: low
- size: function
- cause: collapse capability inferred from asset presence
- confidence: sure

## A pending SVG import can insert into a replacement document
- where: apps/draw/src/fileCommands.ts:79 (useFileCommands)
- scenario: Pick a large SVG with Import, then invoke New while File.text() is still pending → New clears the old document but the pending import adds its nodes to the new blank page because both commands use the same scene. The import should finish on the document it started on or be canceled when that document is replaced.
- evidence: read
- severity: medium
- fix: apps/draw/src/openSvg.ts, apps/draw/src/svgOpenOrder.ts
- size: function
- cause: document replacement only invalidates pending opens
- confidence: sure

## Hashes that only share a route prefix open a dev surface
- where: apps/draw/src/main.tsx:81 (Root)
- scenario: Navigate to #/dev/registry-old or #/dev/assets-backup → the router replaces the drawing with a dev surface even though these hashes name none of the declared dev routes. Unrecognized hashes should render the main app.
- evidence: read
- severity: low
- size: line
- cause: prefix matching ignores the route boundary
- confidence: sure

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
