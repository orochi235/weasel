# audio_4 single-pass review

Reviewed the twelve-file area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Voice ownership, worklet messaging, mixer timing, and backend parity | 1 |

## AUDIO4-01 · P3 · Extending a voice fade can cut it short on the worklet backend

The voice handle allows another stop with a fade while a fade is already in progress, writing a fresh gain ramp and stop time at `packages/audio/src/voices.ts:162`. The worklet mixer keeps the earliest stop time at `packages/audio/src/worklet/voiceMixer.ts:78`. When the new ramp ends later than the original stop, the worklet removes the voice at the original time before the new ramp reaches zero.

Static review only. Stopped after one pass.
