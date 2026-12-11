# core.interactions.gestures_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed the ten files covering drag lifecycle, point conversion, radial and rectangular drag overlays, gesture frames, and pointer drag and drop. One finding from static inspection.

### Low — A threshold callback can leave the drag move processing a closed gesture

In `packages/core/src/interactions/gestures/dragGesture/dragGesture.ts`, `move` calls the host's `thresholdReached` callback and continues with the captured gesture state. If that callback cancels the gesture and returns true, `move` still marks the old gesture active and invokes `onActivate` before checking if the gesture changed. The activation context reads a cleared state, and the controller can report an active phase with no gesture left to move or end. The existing reentrancy check only runs after activation.
