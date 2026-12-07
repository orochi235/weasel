# ui.components.Segmented — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of segment rendering, keyboard selection, and sweep state.

## Findings

### [Medium] Reordering segments during a sweep can make Escape revert the wrong segment

`packages/ui/src/components/Segmented/segmentSweep.tsx:93` keys the gesture by numeric index. Lines 109–112 apply the sweep through the latest positional selection model and line 119 reverts the captured run through that same live model. If the owner inserts or reorders items while a sweep is active, an index previously edited can point to another value at cancel time. Escape can then change a segment the user never swept and leave the original change applied.
