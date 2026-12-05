# geom.paths.part2_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered path markers, outline merging, path stations and distance, path-data parsing, extensions, and world-space edits.

## A world-space edit on a singular pose can be transformed again when displayed

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/pathInWorld.ts` at `worldEditToStorage` and `pathInWorld`. When the pose cannot be inverted, storage uses the edited geometry as drawn, but retains the pose's original transform. The forward path then reapplies that transform. For a pose that collapses one axis, an edit with extent along that axis is collapsed again, violating the documented round trip. Store the already transformed path with a neutral frame or surface the non-invertible pose to callers before accepting the edit.
