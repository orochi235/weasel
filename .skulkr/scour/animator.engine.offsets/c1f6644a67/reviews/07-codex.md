# animator.engine_4 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed lane storage, offset math and target ownership, target physics and tweens, parked voices, and standalone physics. One finding from static inspection.

### Low — Retargeting from the final physics tick can lose the new destination

`packages/animator/src/engine/physicsAnimation.ts:104` invokes the consumer's `onTick` with the exact destination after observing that the voice has landed. If that callback calls `setTarget` or `setVelocity` on the same handle, the handle updates the voice, but the surrounding tick still ends it immediately. The newly requested motion produces no subsequent frame and the caller receives completion for the old landing.
