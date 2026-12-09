# core.canvas.part2_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Compared all 24 area files with the prior reviewed state and inspected changed code and its callers. Checked the new painter content key lookup against scene-specific painter resolution and the outline conversion callers. The existing level-of-detail finding still applies. No runtime tests run.

### Low — A one-rung level-of-detail override has no effect

`packages/core/src/canvas/lod/lodWalk.ts:135` returns no choice for fewer than two rungs. A group with a single box rung intended to apply at all sizes can still draw its ordinary contents.
