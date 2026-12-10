# d3 single-pass review

Reviewed the fifteen-file area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Data joins, transition ordering, cancellation, and removal | 1 |

## D3-01 · P3 · A transition can launch tweens after an interrupt listener cancels it

At `packages/d3/src/transitionRuns.ts:58`, a starting item interrupts the older transition before creating its own tween handles. That interruption can synchronously call a listener that cancels the starting transition. The cancellation finds no handles to stop. When the listener returns, the start path proceeds without checking cancellation again, so the canceled transition can still launch tweens and change the scene.

Static review only. Stopped after one pass.
