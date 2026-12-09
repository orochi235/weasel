# Weasel single-pass review of core.canvas.renderWorker

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 23 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Worker frame synchronization, request lifecycles, and image transfers | 1 |

## D1. A late snapshot leaves its transferred bitmap open

- Where `packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:207` (snapshot message handling)
- Severity low
- Scenario A worker returns an image snapshot after the page's request has timed out, while the worker is still running. The timeout already gave the caller a null result. The arriving bitmap is ignored by the request table and nobody closes it, leaving the browser to reclaim its backing resources later. Repeated slow snapshots can increase memory pressure.
- Evidence Static trace. The handler passes the transferred bitmap to `settle`, which returns immediately for an ID that is no longer waiting. No runtime probe.

Stopped after the requested single pass.
