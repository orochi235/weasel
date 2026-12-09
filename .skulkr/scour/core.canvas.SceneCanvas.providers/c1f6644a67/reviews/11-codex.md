# Weasel single-pass review of core.canvas.SceneCanvas.part1_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 18 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Canvas input and provider wiring, contribution callbacks, and default declarations | 1 |

## D1. Reusing a frame callback in a new phase can leave it waiting on an idle canvas

- Where `packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:74` (`useContributionFrameHooks`)
- Severity low
- Scenario After the canvas becomes idle, a contribution adds a callback to `afterPaint` using the same function object already registered for `beforePaint`. The new phase is subscribed, but the redraw check sees the callback in its previous function set and requests no frame. The new phase then waits for an unrelated redraw, even though the hook promises to schedule an initial frame for arriving callbacks.
- Evidence Static review of the phase subscriptions and the redraw check. No runtime probe.

Stopped after the requested single pass.
