## Preferences offers Collapse for chrome that cannot be collapsed
- where: apps/draw/src/drawPrefsDialog.tsx:102 (SurfacesEditor)
- scenario: With a command asset displayed as a toolbar or menu, check its Collapsed box in Preferences. The box checks and persists a flag but the current surface does not collapse. Alt-clicking an actual panel's Collapsed box also rewrites the dormant flags of these other surfaces.
- evidence: read
- severity: low
- fix:
- size: function
- cause: collapse eligibility uses asset existence instead of its active surface
- confidence: sure

## Draw leaves a global text painter registered across hot updates
- where: apps/draw/src/drawDocument.ts:63 (module initialization)
- scenario: Edit drawDocument.ts in the Vite dev server and let the update reach the entry's hot-dispose boundary. The new module registers TEXT_PAINTER again while the old registration remains. With the same painter object each update adds a permanent entry, and if the painter object also changed the registry rejects its duplicate ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: global registration disposer discarded
- confidence: sure

## Long text can push the mode breadcrumb controls outside the workspace
- where: apps/draw/src/modality/chrome/ModeBreadcrumb.module.css:21 (.label)
- scenario: Edit a text node containing a URL or another unbroken string wider than the workspace. useModeTargetLabel supplies the full text as a flex item with its automatic minimum width. The label overflows the bar and pushes Exit beyond the workspace edge. The label should give up space so the exit control remains reachable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbounded flex-item minimum width
- confidence: sure

## An SVG import can land in a replacement document
- where: apps/draw/src/fileCommands.ts:79 (useFileCommands)
- scenario: Pick a large SVG with Import, then choose New while the selected file is still being read. New replaces the contents of the same scene and invalidates pending Open requests. The import still resolves against that scene and inserts its nodes into the newly created drawing. An import initiated against the old document should be invalidated by the replacement.
- evidence: read
- severity: medium
- fix: apps/draw/src/openSvg.ts, apps/draw/src/svgOpenOrder.ts
- size: design
- cause: pending imports have no document replacement guard
- confidence: sure

## A failed dev route import takes down the hash router
- where: apps/draw/src/main.tsx:99 (Root)
- scenario: With Draw already loaded, go offline and navigate to a dev route whose chunk has never loaded. The lazy import rejects. If the stale-chunk recovery cannot recover the import, Suspense handles only the pending state and there is no error boundary around the dev surface. The root unmounts, including the hashchange listener, so navigating back to the drawing hash cannot recover the editor without a reload.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lazy route rejection escapes the router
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

<!-- done: 5 findings, files read: 25 -->
