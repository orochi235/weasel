# hud.loupe — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered HUD aim routing, lens controls and drawing, vector view ownership, framebuffer readback, and refresh and teardown behavior. Compared candidates with the existing loupe defects.

## The pixel loupe can keep showing its previous picture after sampling fails

Low severity. Confirmed by source inspection in `packages/hud/src/loupe/pixelReadback.ts` at `read` and `draw`. A refresh can consume the pending request and find no readable framebuffer region. That early exit leaves the previous bitmap installed, as does a rejected bitmap conversion. Drawing continues to sample the old image over the backdrop, even though it may belong to an earlier aim. Clear or explicitly mark the old picture when the current region cannot be read.
