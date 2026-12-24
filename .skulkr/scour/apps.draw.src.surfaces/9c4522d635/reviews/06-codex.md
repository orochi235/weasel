## An open Loupe menu ignores external changes until its first write
- where: apps/draw/src/surfaces/SchemaSurfaces.tsx:69 (SchemaMenu)
- scenario: Move Loupe to the menu surface, turn the loupe on via its registered toggle, then open its menu for the first time. Move the pointer so the sampled color changes, or close the loupe through its own controls while the menu stays open. The menu resolves from the old binding and can keep showing an old swatch or controls for a loupe that is off. It should update with the same host state as the toolbar and panel. BarMenu redraws on schema changes, but the memoized schema has no binding dependency and its value-driven redraw is gated on a prior write from that menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useRedrawOnWrite.ts, packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: menu invalidation gated on local writes
- confidence: sure

## Moving a surface by keyboard drops focus when its trigger unmounts
- where: apps/draw/src/surfaces/surfaceSwitch.tsx:95 (SurfaceSwitchButton)
- scenario: Tab to the Layers panel's surface switch and choose Show as toolbar with the keyboard. The pref write removes the panel and all of its focus targets. MenuButton's close behavior restores focus to its own trigger, which is removed in this transition. No handoff focuses the new Layers control, so keyboard navigation resumes from document focus instead of at the relocated Layers surface.
- evidence: read
- severity: medium
- fix: apps/draw/src/surfaces/SchemaSurfaces.tsx, apps/draw/src/surfaces/StripSurfaces.tsx
- size: design
- cause: focus restoration targets the removed surface
- confidence: sure

## The strip leaves a border when every docked surface is hidden
- where: apps/draw/src/surfaces/StripSurfaces.tsx:47 (StripDock)
- scenario: With the default dock layout, hide Arrange, Pathfinder, Path, Constraints, and Loupe. Colors, Layers, and History already render in the sidebar. The dock still sees saved rows full of offered IDs and renders the strip container with its bottom border even though every bar renders null. The empty edge should collapse while retaining the saved bar positions.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: function
- cause: edge visibility counts saved rows instead of drawn bars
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

<!-- done: 3 findings, files read: 16 -->
