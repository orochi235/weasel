# Single review pass for `apps.site.demos.part4`

> Dealt by skulkr from a review of `apps.site.demos.part4`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 49 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Demo input, rendered output, and error reporting | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A raster failure leaves the demo stuck on “rendering…”

[RenderToPixelsDemo.tsx](apps/site/demos/RenderToPixelsDemo.tsx#L73) · Low · Source-traced

The demo catches warm-up failures before starting the raster work, but has no rejection handler after it. If rasterization throws, for example when its WebGL2 context cannot be created or is lost, the promise rejects without updating the readout. The user sees the initial “rendering…” status indefinitely and cannot distinguish the failure from a slow render.

No runtime tests were run.
