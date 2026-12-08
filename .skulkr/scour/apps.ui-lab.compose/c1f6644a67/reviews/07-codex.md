# apps.ui-lab_1 single-pass review

Reviewed the thirteen files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Badge composition, effect editing, spline interaction, presets, and JSX export | 1 |

## UILAB1-01 · P3 · Spline anchor position and weight require a pointer

The spline editor disables keyboard dispatch at `apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:43` and renders its anchor markers without focusable controls. The associated row exposes a keyboard-operable anchor count, but no fields for an individual anchor's position or weight. A keyboard-only user can change the count but cannot shape the curve by moving or weighting those anchors.

Static review only. Stopped after one pass.
