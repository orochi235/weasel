# geom.paths.part2_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered path origin and structure, SVG path output, handle editing, path effects, endpoint extension, repetition, resampling, path equality, curve fitting, segment measurements and conversion, and simplification.

## Spacing-based resampling can exceed its documented anchor limit

Low severity. Confirmed by source inspection in `packages/geom/src/paths/resamplePath.ts` at `allocate` and `appendSpan`. The spacing branch checks the number of pieces before accepting the allocation. Each open subpath also retains an initial anchor, and single-anchor subpaths contribute anchors without contributing any pieces. The accepted allocation can therefore produce more than 10,000 anchors even for straight geometry where fitting adds no subdivisions. The spacing budget should include the anchors that the output retains independently of piece allocation.
