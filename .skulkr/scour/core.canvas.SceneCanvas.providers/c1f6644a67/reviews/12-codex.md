# core.canvas.SceneCanvas.part1_1 single-pass review

Reviewed the 18 files in the Skulkr area manifest at Weasel main commit `8555c85eec15ffd0028741c5241fad5fc471bfc9`.

| Pass | Focus | New findings | Cumulative |
| --- | --- | ---: | ---: |
| 1 | SceneCanvas provider wiring, input and prop forwarding, contribution lifecycle, and preset reflection | 1 | 1 |

## SC1-01 · P3 · A reused frame callback can leave a new contribution waiting for a paint

At `packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:74`, the redraw decision compares a set of callback references across renders. With an idle canvas already holding contribution A with `beforePaint: draw`, add a second eligible contribution B with a different ID but the same `beforePaint: draw` reference. The frame subscription was already present and the set of callback references is unchanged. This hook therefore requests no redraw even though the next frame should invoke the callback once for each of the two contribution entries. The new entry waits for an unrelated redraw. The existing frame-hook test covers adding an entry with a fresh callback reference.

Evidence is from static inspection of the subscription and redraw effects and their existing tests. No tests ran. Stopped after the requested single pass.
