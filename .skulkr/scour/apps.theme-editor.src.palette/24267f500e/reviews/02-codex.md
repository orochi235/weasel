# apps.theme-editor.src_5 single-pass review

Reviewed the nine files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Palette data, constraint diagnostics, preset migration, and draft storage | 1 |

## THEMEEDITOR-SRC5-01 · P3 · Palette history migration can lose the only stored copy

The migration at `apps/theme-editor/src/presets.ts:143` removes the legacy history before attempting to save it under the new key. It ignores the result of the new write. If removal succeeds and the new write is refused, the load returns without the undo history and the old key is gone, so another load cannot retry the migration.

Static review only. Stopped after one pass.
