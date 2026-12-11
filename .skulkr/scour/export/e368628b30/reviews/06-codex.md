# export — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered region capture, revision retries, diagnostics and strict export, format dispatch, page selection, PNG lifecycle, and selection bounds.

## Selection export can crop copies drawn by nested containers

Medium severity. Confirmed by source inspection in `packages/export/src/selectionRegion.ts:36`. For a selected outer group, its base drawn bounds include the original poses of its descendants. The explicit copy expansion walks from the selected group upward, so it misses copy transforms declared on a nested group below it. If the nested group draws a translated copy beyond the outer group's ordinary bounds, that copy can be clipped out of the export. Selection bounds should include rendered copies introduced anywhere inside the selected subtree.

## Resource loading and capture can use different resolved regions

Low severity. Confirmed by source inspection in `packages/export/src/captureExport.ts:61`. A function-backed region is resolved before the warm step, then resolved again after the asynchronous warm finishes. A resolver that follows mutable viewport bounds can return a different region after a pan even though the scene content version is unchanged. The capture can then read a region whose resources were never warmed by that attempt. Use the same resolved regions for warming and capture within an attempt.
