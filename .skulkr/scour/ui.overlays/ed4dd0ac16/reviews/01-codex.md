# ui.part1_3 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] An infinite animation on an overlay can keep the closed overlay mounted

`packages/ui/src/overlays/overlayAnimation.ts:40` waits for every animation returned by the element. A consumer animation with infinite iterations never resolves its `finished` promise, so the exit callback at line 47 does not run and the overlay can remain mounted after close.
