# animator.engine_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed core pacing and clock transitions, decay conversion, frame processing, and compositor eligibility, motion sampling, scheduling, and handoff teardown. One finding from static inspection.

### Medium — A throwing style callback can strand a compositor animation

`packages/animator/src/engine/handoff/run.ts:117` marks a run gone before writing its last inline style. That write invokes the element target's consumer-provided style callback. If it throws during cancellation or completion, the subsequent browser cancellation, handoff removal, and target reset are skipped. Later teardown sees the run as already gone. The element can keep its compositor style and the target can remain occupied after the animator has retired the work.
