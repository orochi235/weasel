# apps.draw.src.surfaces review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: command, panel, menu and toolbar surfaces, switching and visibility state, layout preferences, and migration.

## Findings

1. **The Corner shape migration rewrites dock placement to an asset the dock excludes.** The migration promises to keep the old toolbar placement by renaming the dock, floating, and end-placement references from `corners` to `fillets` (`apps/draw/src/surfaces/prefsMigration.ts:68`). Fillets is declared as a command-row asset (`apps/draw/src/surfaces/pathCommandAssets.tsx:54`), and the strip omits command-row assets when building its dockable bars (`apps/draw/src/surfaces/StripSurfaces.tsx:20`). A migrated dock or floating placement therefore cannot restore the old position.
