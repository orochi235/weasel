# apps.site.demos.part4_5 single-pass review

Reviewed the eight files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Pointer lifecycle, drawing coordinates, and demo state | 1 |

## DEMO45-01 · P3 · Routing demo can drop boxes short of the release point

The box move action updates positions in its move callback at `apps/site/demos/RoutingDemo.tsx:147`. The demo forwards the release coordinates at line 331, but the dispatcher sends that event to the end callback at `packages/routing/src/interactions/dispatcher/gestureRun.ts:177`. The move action provides no end callback. If the release point differs from the last move sample, the box stays at the last sampled position.

Evidence is from static inspection of the demo and dispatcher. Browser behavior was not tested. Stopped after one pass.
