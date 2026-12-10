# apps.site.demos.part1_1 single-pass review

Reviewed the 21 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo initialization, tool and selection wiring, animation, audio controls, and clip editing | 1 |

## DEMO11-01 · P3 · Audio enable failures have no user-facing feedback

`apps/site/demos/AudioDemo.tsx:172` handles only a fulfilled `engine.unlock()` call. The engine propagates a live audio context's resume error, so if selecting Enable audio fails, the promise rejection is unhandled and the demo gives the user no reason why sound did not start. The control should report the failure and remain available for retry.

Evidence is from the button handler and the audio engine's resume path. No browser tests ran. Stopped after the requested single pass.
