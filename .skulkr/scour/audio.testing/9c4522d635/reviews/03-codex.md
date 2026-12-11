# audio.testing single-pass review

Reviewed the audio testing area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`. The manifest contains fourteen files.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Offline rendering, test doubles, graph traversal, and signal measurements | 1 |

## AUDIOTEST-01 · P3 · An exception during the first worklet hold leaves rendering paused

At `packages/audio/src/testing/renderEngine.ts:75`, the first-quantum callback runs while offline rendering is suspended. If it throws, the subsequent resume and engine disposal are skipped. The helper rejects, but the underlying render remains suspended. The later-quantum path already resumes in a finally block, so the cleanup depends on where the callback was scheduled.

Static review only. Stopped after one pass.
