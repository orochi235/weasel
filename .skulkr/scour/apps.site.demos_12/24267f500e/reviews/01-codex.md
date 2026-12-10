# apps.site.demos.part5_1 single-pass review

Reviewed the nine files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Scene updates, grid and selection controls, and score playback | 1 |

## DEMO51-01 · P3 · Score demo gives no feedback when audio unlock fails

At `apps/site/demos/ScoreDemo.tsx:83`, the Play handler starts the score only after the audio engine unlocks. The engine propagates a rejected context resume while it remains live (`packages/audio/src/createAudioEngine.ts:343`). The handler has no rejection path. If resume fails, playback stays stopped, the controls show no error, and the rejected promise goes unhandled.

Static review only. Stopped after the requested single pass.
