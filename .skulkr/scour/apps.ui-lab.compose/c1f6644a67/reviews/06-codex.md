# Single review pass for `apps.ui-lab`

> Dealt by skulkr from a review of `apps.ui-lab`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 28 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Badge presets, clipboard feedback, and spline editing | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. An older clipboard result can clear confirmation for a newer copy

[PresetsPanel.tsx](apps/ui-lab/src/badge/compose/PresetsPanel.tsx#L19) · Low · Source-traced

Copy JSX stays enabled while a clipboard write is pending. If a user copies one badge, changes it, and copies again, either completion can update the confirmation state. A late completion of the first request can hide the success message already shown for the second one because the recorded text no longer matches the current snippet.

No runtime tests were run.
