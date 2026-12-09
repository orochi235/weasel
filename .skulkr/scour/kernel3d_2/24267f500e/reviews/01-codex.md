# kernel3d_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered 3D pose composition, camera and scene dependencies, ground projection, insertion, settings, and arrowhead dimensions.

## Inserting on inclined ground can put the footprint center off the ground

Medium severity. Confirmed by source inspection in `packages/kernel3d/src/insert.ts` at `footprintOf` and in `packages/kernel3d/src/ground.ts` at `groundHit` and `groundAxes`. The pointer is cast onto the plane perpendicular to the actual up vector, but the footprint center is rebuilt with its dominant up-axis coordinate set to zero. For a tilted ground normal, the projected hit generally needs a nonzero value on that axis to remain on the plane. A node factory can receive a center above or below where the user placed it. Preserve the ground-plane center when assembling the footprint.
