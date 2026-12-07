# geom.booleans_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered boolean operations, curve tracing, cutting and snipping, face winding, ring fill, and mesh outline reconstruction.

## Snipping can cause an unfilled open path to gain a fill

Medium severity. Confirmed by source inspection in `packages/geom/src/booleans/splitBySegment.ts` at `snipPathByPolyline` and `packages/geom/src/booleans/cutRegions.ts` at `writePath`. Snipping copies the source fill rule but drops its explicit `openFill` setting from both cut runs and untouched subpaths. With the default open-fill policy, a curved or bent run from an `openFill: 'none'` path then fills back to its start. An untouched open contour returned with other results can also change appearance and hit behavior. Carry the source's explicit open-fill policy into the resulting paths.
