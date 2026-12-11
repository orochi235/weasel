# audio_3 single-pass review

Reviewed the nine-file audio area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Score playback, sound cache lifetime, stream and synth startup, and timer fallback | 1 |

## AUDIO3-01 · P3 · A failed batch load can retain decoded sounds without returning their handles

At `packages/audio/src/soundCache.ts:77`, the batch rejects as soon as one load fails. Sibling requests continue, and each successful decode registers its buffer independently. Those buffers remain cached even though the caller gets no handles from the failed batch. Recovering and freeing them requires requesting the successful URLs again or clearing the cache, which also discards unrelated sounds.

Static review only. Stopped after one pass.
