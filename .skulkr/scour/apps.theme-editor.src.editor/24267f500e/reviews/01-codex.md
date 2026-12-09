# Single review pass for `apps.theme-editor.src`

> Dealt by skulkr from a review of `apps.theme-editor.src`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 50 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Theme switching, reloads, draft retention, and history persistence | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Reloading one theme can remount the editor for another theme

[ThemeEditor.tsx](apps/theme-editor/src/ThemeEditor.tsx#L108) · Low · Source-traced

Reload from disk awaits the selected theme's read and draft deletion, then increments a generation shared by every theme's workbench key. The theme picker remains available while the read is pending. If the user switches themes before the old reload finishes, the generation change remounts the new theme's workbench too. That resets its local editor state and can discard a draft edit that has not been persisted, such as one that currently fails to derive.

No runtime tests were run.
