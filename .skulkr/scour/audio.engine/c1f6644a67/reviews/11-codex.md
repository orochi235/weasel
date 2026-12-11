# audio_1 single-pass review

Reviewed the eleven files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Engine lifecycle, scheduling and fades, buses, and effect helpers | 1 |

## AUDIO1-01 · P3 · A graph cleanup error can prevent the engine from finishing disposal

The engine marks itself disposed before cleanup at `packages/audio/src/createAudioEngine.ts:322`. Its patch-graph cleanup at line 332 can propagate an exception from a caller-supplied node disposal hook. That stops the engine before it clears cached sounds, disposes the bus graph, disconnects the master, or closes an owned context. Calling dispose again exits at the initial guard, so it cannot complete the skipped cleanup.

Static review only. Stopped after one pass.
