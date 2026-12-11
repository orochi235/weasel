# animator.engine_3 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed the seven files covering compositor startup and takeback, the browser animation fixture, and single-target and row hold creation, folding, and release. One finding from static inspection.

### Low — Reverse takeback can briefly move an animation forward

`packages/animator/src/engine/handoff/takeBack.ts:62` gives a reverse continuation a duration of at least one millisecond and also uses that duration as the original motion's sample endpoint. When the compositor run is less than one millisecond from its start, the continuation initially samples at one millisecond instead of its actual position. Taking it back to the main thread can briefly jump forward before it resumes reversing, especially for a short animation.
