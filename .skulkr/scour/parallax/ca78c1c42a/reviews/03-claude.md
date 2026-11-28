# Findings: parallax

## A plain `ParallaxOptions` object (and the object `plane.get()` returns) is read live, so a caller's edit to it moves the plane at the next unrelated repaint with no notification
- where: packages/parallax/src/createParallaxLayer.ts:45 (createParallaxLayer, `read`); packages/parallax/src/createParallaxPlane.ts:26 (`get`)
- scenario: `const opts = { pan: 0.5 }; createParallaxLayer({ ..., parallax: opts })`, then `opts.pan = 0.2`. Nothing repaints, but the next repaint for any other reason (a hover, a scene edit) draws the plane at the new pan, so the backdrop jumps at an unrelated moment. The same happens for `plane.get().pan.x = 0.2` on a `createParallaxPlane`, whose internal `current` is handed out by reference, even though `copyOpts` exists so that a caller's edit "is not a change nobody heard" (docs/unruled.md, 2026-11-10 ruling). Expected: fixed opts are snapshotted when the layer is built, and `get` hands out nothing the caller can mutate in place (or the copying is dropped as a guarantee).
- evidence: read
- severity: low
- fix: packages/parallax/src/createParallaxLayer.ts, packages/parallax/src/createParallaxPlane.ts
- size: line
- cause: options captured by reference, not copied
- confidence: likely

## Files read
packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 1 findings, files read: 6 -->
