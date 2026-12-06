# geom.paths.part1_4 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered Euler spirals, extrema insertion, fairing, cubic fitting, region growth, handle editing, joining, and the Knead brush.

## Moving a path far from the world origin can make Fair Anchors ignore a visible change

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/fairing.ts` at `movedFar`. The final no-op check estimates float32 rounding from absolute world coordinates. Paths with a local origin store float32 offsets from that origin, so a path translated far away can retain fine local precision. At a world coordinate of one million, the check allows roughly 7.6 units of handle movement before treating it as real. If every adjustment falls below that threshold, the function restores the old handles even when the same curve near zero would be faired. Base the no-op tolerance on local precision and handle length.
