## Keyboard focus on the drawing canvas is invisible
- where: apps/draw/src/app.css:154 (.wd-canvas-host canvas:focus-visible)
- scenario: Tab through the editor until focus reaches the drawing canvas. The stylesheet suppresses the browser's keyboard focus outline, so the user cannot see that the canvas now receives keystrokes. Keyboard focus should remain visible.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional focus outline suppression
- confidence: sure

## Mode tint covers other visible pages
- where: apps/draw/src/Workspace.tsx:103 (Workspace)
- scenario: Add a second page, zoom out until both pages are visible, and enter a mode with a workspace tint. The paper layer paints both sheets, but the tint excludes only the shown sheet, so it changes the appearance of the neighboring sheet. The tint should cover the workspace around both sheets.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/modes/modeLayers.ts
- size: design
- cause: single-page tint exclusion in a multi-page workspace
- confidence: sure

## Sidebar controls are clipped in narrow editor windows
- where: apps/draw/src/app.css:76 (.wd-app .wd-sidebar.right)
- scenario: Leave both sidebars visible and narrow the window to 390 CSS pixels. The left sidebar needs 72px, the stage needs at least 160px, and the right sidebar needs at least 200px, even before counting the resize handle. The document hides overflow, so controls extending past the right edge cannot be reached by horizontally scrolling the window. The layout should keep the panel reachable at that width.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: combined flex minimum widths exceed clipped viewport
- confidence: sure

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
