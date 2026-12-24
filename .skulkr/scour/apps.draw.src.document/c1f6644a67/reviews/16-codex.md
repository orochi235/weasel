## A pending SVG import can land in a replacement document
- where: apps/draw/src/fileCommands.ts:78 (useFileCommands)
- scenario: Choose an SVG to import, then use New while its asynchronous file read is pending. New invalidates pending Opens and replaces the pages on the same scene instance. Import has no corresponding invalidation check, so when the read finishes its shapes are added to the new blank document.
- evidence: read
- severity: medium
- fix: apps/draw/src/openSvg.ts, apps/draw/src/svgOpenOrder.ts
- size: design
- cause: import has no document-replacement guard
- confidence: sure

## A long mode label can push the Exit button outside the workspace
- where: apps/draw/src/modality/chrome/ModeBreadcrumb.module.css:21 (label)
- scenario: Enter a group with a long unbroken name, or edit text containing a long URL with no node label. The breadcrumb uses the name or text as a flex item with its automatic minimum width. In a narrow workspace it pushes Exit beyond the edge, where the canvas host clips it. The label should truncate and leave the button reachable.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: unbounded flex item minimum width
- confidence: sure

## Reloading the document module accumulates text painter registrations
- where: apps/draw/src/drawDocument.ts:63 (module initialization)
- scenario: In a Vite dev session, edit drawDocument.ts so it is reevaluated through a React refresh boundary while core remains loaded. The default node shape registry appends a registration even for the same painter object. The module discards the disposer, so repeated refreshes retain each registration. If a refresh also replaces the painter object while preserving the registry, the stale registration can instead cause an ExtensionConflictError.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: global registration has no hot-reload cleanup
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
<!-- done: 3 findings, files read: 25 -->
