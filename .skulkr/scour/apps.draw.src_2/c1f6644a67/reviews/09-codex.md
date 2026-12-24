## Keyboard focus has no visible indicator on the drawing canvas
- where: apps/draw/src/app.css:155 (canvas focus-visible rule)
- scenario: Tab from the editor controls to the Drawing canvas. It takes keyboard focus and routes shortcuts, but the CSS removes the browser's focus indicator with no replacement on the canvas.
- evidence: read
- severity: medium
- fix: apps/draw/src/app.css
- size: line
- cause: suppressed focus-visible outline
- confidence: sure

## The sidebars force the workspace row wider than a narrow window
- where: apps/draw/src/app.css:119 (.wd-stage)
- scenario: Open Draw in a 375px-wide window with both sidebars shown. The stage needs 160px, the right sidebar needs 200px, and the left sidebar cannot shrink below its 72px width. The row therefore extends beyond the window even before the resize handle is included, leaving part of Properties offscreen and requiring horizontal scrolling to see the editor.
- evidence: read
- severity: medium
- fix: apps/draw/src/app.css
- size: design
- cause: combined flex minimum widths exceed the viewport
- confidence: sure

## A queued filename save can restore retired background metadata
- where: apps/draw/src/docPersistence.ts:60 (docEntry)
- scenario: In a restored legacy drawing with a colored background, change the background to white and rename the file while an earlier filename save is still pending. The next filename save can capture the old background field before the white scene save retires it, then write that field back after retirement. On reload before another scene save retires it, loadInitialDoc sees the white scene's absent background key and restores the old color.
- evidence: read
- severity: medium
- fix: apps/draw/src/docBackground.ts, apps/draw/src/sceneLoading.ts, apps/draw/src/useDocumentState.ts
- size: design
- cause: queued legacy metadata copy and absence used for both white and unmigrated
- confidence: likely

## Files read
apps/draw/src/Workspace.tsx
apps/draw/src/app.css
apps/draw/src/appCommands/actions.tsx
apps/draw/src/appCommands/depSchemaAugmentation.ts
apps/draw/src/appCommands/index.ts
apps/draw/src/clipboardSvg.ts
apps/draw/src/colorMode.tsx
apps/draw/src/constraintKeys.ts
apps/draw/src/docBackground.ts
apps/draw/src/docPersistence.ts
<!-- done: 3 findings, files read: 10 -->
