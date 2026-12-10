# apps.site.demos.part4_3 single-pass review

Reviewed the 11 files in the Skulkr area manifest at Weasel main commit `8d3dede03e0e9f8480803c3747164496f77fc13e`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo controls, path editing and reset, registry state, and headless raster output | 1 |

## DEMO43-01 · P3 · A raster failure leaves the demo stuck on “rendering…”

`apps/site/demos/RenderToPixelsDemo.tsx:75` calls the rasterizer from a promise fulfillment handler with no subsequent rejection handler. The rasterizer can throw if its WebGL2 context is lost. That failure leaves the readout at its initial “rendering…” message and the output canvas empty, even though the attempt ended. The demo should replace the progress message with a failure status.

Evidence is from the effect and the rasterizer's context-loss path. No browser tests ran. Stopped after the requested single pass.
