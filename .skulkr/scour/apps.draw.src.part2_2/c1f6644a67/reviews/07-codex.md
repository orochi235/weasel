# apps.draw.src.part2_2 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d449df311454`
- Passes: 1
- Verification: source inspection
- Scope: saved scene and clipboard paint migration, preference definitions, store setup, and legacy preference import.

## Findings

1. **An unreadable legacy preferences blob can be deleted without importing any settings.** When JSON parsing fails, the importer sets the result to undefined and skips the version guard (`apps/draw/src/prefs.ts:302`). The record collector then has nothing to import, but the importer still schedules removal of the original blob after a successful store flush (`:311`, `:322`). On that path the user loses the remaining copy of the legacy settings, including any content that could have been recovered from the malformed blob.
