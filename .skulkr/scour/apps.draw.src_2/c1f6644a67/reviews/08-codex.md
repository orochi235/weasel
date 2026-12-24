## The eyedropper samples art at full opacity while the workspace displays it dimmed
- where: apps/draw/src/Workspace.tsx:210 (Workspace)
- scenario: Enter a group with a solid shape outside it and hover that shape with the eyedropper → the sampler receives the loupe's paper and undimmed scene, while Workspace paints the shape through the entered-group alpha. The sampled color should match the visible composite.
- evidence: read
- severity: medium
- fix: apps/draw/src/pageLayers.ts, apps/draw/src/Editor.tsx
- size: design
- cause: sampling pipeline bypasses workspace opacity
- confidence: likely

## Tabbing to the canvas gives no visible focus indication
- where: apps/draw/src/app.css:154 (canvas focus rules)
- scenario: Tab from the surrounding controls onto the focusable Drawing canvas → both the browser focus outline and its keyboard-visible variant are suppressed, leaving the keyboard user without a visible indication that drawing shortcuts now go to the canvas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus-visible outline suppressed
- confidence: sure

## Narrow windows clip the right sidebar
- where: apps/draw/src/app.css:119 (.wd-stage)
- scenario: Open the editor with both sidebars visible in a 390 px window → the 72 px tools, 160 px stage minimum and 200 px inspector minimum already require 432 px before the resize handle. The document hides overflow, so the inspector's right edge and any controls there are unreachable in that layout.
- evidence: read
- severity: medium
- fix: apps/draw/src/Editor.tsx
- size: design
- cause: combined minimum widths exceed viewport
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
