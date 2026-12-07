# animator_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. The refreshed pass checked the stagger spring change and revisited rig geometry, skinning, and animation supervision.

## A large skin translation can collapse geometry by retaining the bind origin

Medium severity. Confirmed by source inspection in `packages/animator/src/rig/skin.ts` at `skinPath`. The skinning pass calculates moved coordinates in doubles, then always prefers the bind path's origin when it exists. A joint can carry a small path far from that origin, where converting the offsets to float32 rounds distinct points together. A uniform translation should preserve the shape's feature sizes. Rebase the result when the old origin no longer gives the moved geometry adequate precision.
