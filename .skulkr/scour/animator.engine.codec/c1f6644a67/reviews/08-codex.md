# animator.engine_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed the animator API, axis inference, carried velocity, target validation, voice codecs, completion subscriptions, and engine context. One finding from static inspection.

### Low — Resizing an old array can change the inferred shape of a live animation target

`packages/animator/src/engine/axes.ts:66` fixes an array target's axis count and shape when it is inferred, but the generated reconstruction, addition, and write functions continue reading the original array's length. `createTarget` retains those functions after the backing value is replaced. If the caller later reuses and resizes the old array, the live target can still report the original axis count while emitting values of a different length or writing beyond its assigned axis span.
