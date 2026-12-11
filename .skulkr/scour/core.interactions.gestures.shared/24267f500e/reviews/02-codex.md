# core.interactions.gestures_2 single-pass review

Reviewed the six files in the Skulkr manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Handle placement and ownership, gesture types, origin projection, and screen tolerance | 1 |

## GEST2-01 · P3 · Editing a returned handle changes later resize anchors

`packages/core/src/interactions/gestures/resizeHandles.ts:143` returns a fresh corner handle but gives it the shared anchor object from the canonical table. The public return type lets callers write `anchor.x` and `anchor.y`. If a caller adapts its returned top-left handle by setting `anchor.x = 'free'`, subsequent calls report that change even on other canvases. A later resize using that entry can leave the horizontal extent untouched instead of holding the opposite edge. A returned handle's local edits should have no effect on later handle calculations.

Evidence is from the public types and shared object identity in the handle table and helper. No tests ran. Stopped after the requested single pass.
