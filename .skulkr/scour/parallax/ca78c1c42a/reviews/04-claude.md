# Findings: parallax

## `createParallaxPlane`'s `get` hands out its internal opts, so a caller editing the returned pair changes the plane with no notification and poisons the next `set` comparison
- where: packages/parallax/src/createParallaxPlane.ts:26 (createParallaxPlane, `get`)
- scenario: `const o = plane.get(); o.pan.x = 0.8;` (or an animator that reads `get().anchor` and bumps `.x` in place) → the plane's stored `current` changes, no listener fires, so nothing repaints until something unrelated does; a later `plane.set({ pan: { x: 0.8, y: … } })` then compares equal to the already-mutated `current` and is dropped as "changes nothing", so that write never repaints either. The plane copies every pair on the way in (`copyOpts`, whose comment says the point is that an edit is never "a change nobody heard"), but not on the way out, so the same unheard change is still reachable through `get`. Should hand out a frozen object or a copy (or freeze `current` on each replacement).
- evidence: read
- severity: low
- fix: packages/parallax/src/createParallaxPlane.ts
- size: line
- cause: internal state exposed mutable
- confidence: sure

## Files read
packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 1 findings, files read: 6 -->
