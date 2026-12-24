## Offset distance resets when its toolbar popover closes
- where: apps/draw/src/surfaces/pathCommandAssets.tsx:44 (PATH_COMMAND_ASSETS)
- scenario: Set Offset to a nondefault distance in the command toolbar and close and reopen the popover, or move the controls to a panel. The new OffsetSlider initializes to DISTANCE.default, so the next edit starts from a different distance. The current value should carry across surfaces as Simplify's tolerance does.
- evidence: read
- severity: medium
- fix: apps/draw/src/ui/PathCommands/PathCommands.tsx, apps/draw/src/surfaces/useEditorSurfaceHost.ts, apps/draw/src/surfaces/types.ts
- size: design
- cause: distance held in the mounted control
- confidence: sure

## The Loupe menu can display a different color from the one Copy uses
- where: apps/draw/src/surfaces/SchemaSurfaces.tsx:78 (SchemaMenu)
- scenario: Show the Loupe as a menu, aim it at a colored area, and open the menu while a new sample is still pending. When the sample arrives, the binding changes but the memoized schema keeps its identity. Before any writes from the menu, BarMenu does not redraw on a values change, so the readout keeps the old color (and Copy can stay disabled if no sample had arrived yet). The copy action reads the latest sample. The menu should refresh on that binding change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx, packages/ui/src/components/Bar/useRedrawOnWrite.ts
- size: function
- cause: open menu invalidation ignores external binding changes before the first write
- confidence: sure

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

<!-- done: 2 findings, files read: 16 -->
