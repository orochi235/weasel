# kernel3d_3 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered line packing and rendering, log depth, overlays, path motion, and spatial picking.

## The 3D line pass inherits the preceding draw's blend equation

Medium severity. Confirmed by source inspection in `packages/kernel3d/src/lines/pass.ts` at `createLinePass.draw`. The pass enables blending and sets source-over factors, but it uses whichever blend equation was last installed on the shared context. After a host pass that uses a non-additive equation, lines can composite with the wrong color or opacity despite their own blend factors. Set the equation needed for source-over and restore the host's equations along with the blend factors.
