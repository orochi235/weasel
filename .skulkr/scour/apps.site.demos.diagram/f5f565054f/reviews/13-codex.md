# apps.site.demos.part1_2 single-pass review

Reviewed the 28 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo lifecycle, diagram interactions, canvas sizing, and snapshot feedback | 1 |

## DEMO12-01 · P3 · A failed snapshot leaves the previous image looking current

`apps/site/demos/DebugOverlayDemo.tsx:88` awaits PNG encoding without handling a rejection. The encoder can reject when a 2D canvas cannot be created or the browser fails to encode it. If a previous snapshot exists, a failed attempt leaves that image and its download link visible, with no indication that the new capture failed. The demo should give visible failure feedback while preserving any previous snapshot as such.

Evidence is from static inspection of the snapshot button and raster encoder. No browser tests ran. Stopped after the requested single pass.
