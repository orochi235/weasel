## `createParallaxPlane`'s `get` hands out the plane's own pairs, so editing one and passing it back to `set` does not notify
- where: packages/parallax/src/createParallaxPlane.ts:26 (createParallaxPlane, `get`)
- scenario: an animator tick does `const pan = plane.get().pan; pan.x += 1; plane.set({ pan })`, which is a natural way to nudge one axis. `pan` is the very object `current.pan` holds. Editing it changes `current` in place, so `sameOpts(current, next)` compares the edited object with a copy of itself, finds them equal, and returns before `listeners.emit()`. The layer drawing through the plane never repaints, though the next unrelated repaint picks up the new pan, so the plane jumps. The fix of 2026-11-10 (unruled.md:529) made the plane copy what callers pass in, but not what it gives out. Expected: `set` notifies, because the value really changed since the last notification.
- evidence: read
- severity: low
- fix: packages/parallax/src/createParallaxPlane.ts
- size: line
- cause: internal state returned by reference
- confidence: sure

## Files read
packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 1 findings, files read: 6 -->
