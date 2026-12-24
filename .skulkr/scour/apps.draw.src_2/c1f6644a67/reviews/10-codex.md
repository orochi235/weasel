## The editor clips its controls in narrow windows
- where: apps/draw/src/app.css:119 (.wd-stage)
- scenario: Open the default editor in a 375px-wide viewport with both sidebars visible. The left palette alone takes 72px, the canvas column requires 160px, and the right sidebar requires 200px. The body row therefore exceeds the viewport before counting the resize handle. The right-side controls extend offscreen instead of fitting the window or being reachable through a horizontally scrollable body.
- evidence: read
- severity: medium
- fix: apps/draw/src/app.css
- size: design
- cause: fixed column minimums exceed the viewport
- confidence: sure

## Keyboard focus on the drawing canvas has no visible indicator
- where: apps/draw/src/app.css:155 (.wd-canvas-host canvas:focus-visible)
- scenario: Tab from the editor chrome onto the drawing canvas. It starts receiving keyboard input, but the stylesheet removes the focus-visible outline and supplies no replacement. Keyboard users should be able to tell when the drawing surface has focus.
- evidence: read
- severity: low
- fix: apps/draw/src/app.css
- size: line
- cause: focus-visible outline suppressed
- confidence: sure

## Mode tint covers other visible document pages
- where: apps/draw/src/Workspace.tsx:103 (Workspace)
- scenario: Zoom out until two document pages are visible, then enter a tinted editing mode. The paper layer draws both pages, but the tint cutout protects only the shown page. The second page is tinted along with the workspace even though it is also document paper.
- evidence: read
- severity: low
- fix: packages/core/src/domains/modes/modeLayers.ts
- size: design
- cause: a single page cutout for a multi-page canvas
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
