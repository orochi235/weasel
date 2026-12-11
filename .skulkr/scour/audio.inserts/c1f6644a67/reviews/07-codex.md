# audio_2 single-pass review

Reviewed the fifteen-file area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Insert routing, voice and pattern scheduling, parameter handling, and resume behavior | 1 |

## AUDIO2-01 · P3 · A throwing insert cleanup can strand later edits

When an insert fades out, the route completion callback retires the slot and calls the effect's optional disposal hook (`packages/audio/src/insertRoute.ts:74`, `packages/audio/src/insertSlot.ts:57`). If that hook throws, the insert pump skips its next call at `packages/audio/src/insertPump.ts:54`. Further edits waiting behind the fade can remain unapplied, and callers already waiting for settlement remain pending until something else drives the pump.

Static review only. Stopped after one pass.
