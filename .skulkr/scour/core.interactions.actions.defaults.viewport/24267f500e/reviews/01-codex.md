# core.interactions.actions.defaults_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed tool activation and reset, undo and redo, touch zoom, drag and wheel pans, and viewport zoom and fit. One finding from static inspection.

### Low — Pan inertia can start at the wrong speed after a zoom just before release

`packages/core/src/interactions/actions/defaults/viewportDragPan.ts:148` converts the tracked screen velocity using the base scale from the last drag movement. An external zoom can change the live view after that movement and before release. The coast applies the resulting world deltas to the live camera, so after a zoom-in it can start faster on screen than the measured release velocity. A zoom-out can make it start slower.
