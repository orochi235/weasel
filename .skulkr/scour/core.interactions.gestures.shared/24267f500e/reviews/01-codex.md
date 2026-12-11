# core.interactions.gestures_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed all six files covering resize handles, origin projection, screen tolerance and gesture readers, and gesture contracts. One finding from static inspection.

### Medium — Screen tolerances can apply a parallax scale twice

`packages/core/src/interactions/gestures/shared/screenTolerance.ts:16` converts pixels using the supplied view scale and then applies the plane factor. A move wrapped by `inPlane` already supplies the derived plane view from `deps.view.get()`. The gesture readers also pass the plane map to the behavior context. A move behavior that uses the exported `screenTolerance` helper therefore gets a tolerance multiplied by the plane factor after it has already been converted to plane units. Its effective screen reach can grow or shrink as the parallax zoom changes.
