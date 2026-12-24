## The open Loupe menu can show a stale color before its first edit
- where: apps/draw/src/surfaces/SchemaSurfaces.tsx:78 (SchemaMenu)
- scenario: Set Loupe to Show as menu, enable it, and pin it over a colored shape. Open the Loupe menu and wait for an animation on the canvas to change the sampled color. The binding receives the new sample, but BarMenu retains the rows resolved when it opened until a menu write or a schema change. The Color row can therefore show the old sample while Copy reads the current one.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarMenu.tsx, packages/ui/src/components/Bar/useRedrawOnWrite.ts
- size: function
- cause: open menu rows snapshot bound values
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
