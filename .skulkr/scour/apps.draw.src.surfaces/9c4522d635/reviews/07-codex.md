## Right-clicking the Fillet Radius input opens the toolbar switch menu
- where: apps/draw/src/surfaces/CommandSurfaces.tsx:46 (CommandBarSurface)
- scenario: With a corner selected in path edit, open the Fillet toolbar popover and right-click the editable Radius input to paste a value. BarPopover renders the input in a portal, but React bubbles its context-menu event through the toolbar wrapper. The wrapper opens Show as panel and prevents the native editing menu. The switch should respond to events on the toolbar itself and leave the popover input's context menu available.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: toolbar handler accepts events from portaled descendants
- confidence: likely

## Files read
apps/draw/src/surfaces/CommandSurfaces.tsx
apps/draw/src/surfaces/SchemaSurfaces.module.css
apps/draw/src/surfaces/SchemaSurfaces.tsx
apps/draw/src/surfaces/StripSurfaces.tsx
apps/draw/src/surfaces/appLeaves.tsx
apps/draw/src/surfaces/assets.tsx
apps/draw/src/surfaces/chrome.tsx
apps/draw/src/surfaces/hostContext.ts
apps/draw/src/surfaces/panelAssets.tsx
apps/draw/src/surfaces/pathCommandAssets.module.css
apps/draw/src/surfaces/pathCommandAssets.tsx
apps/draw/src/surfaces/prefsMigration.ts
apps/draw/src/surfaces/surfaceState.ts
apps/draw/src/surfaces/surfaceSwitch.tsx
apps/draw/src/surfaces/types.ts
apps/draw/src/surfaces/useEditorSurfaceHost.ts

<!-- done: 1 findings, files read: 16 -->
