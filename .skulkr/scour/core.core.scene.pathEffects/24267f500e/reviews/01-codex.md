# Weasel single-pass review of core.core.scene.part2_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 15 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Scene notification ordering, output-grid writes, and path effects | 1 |

## D1. A throwing settled callback delays the callbacks queued behind it

- Where `packages/core/src/core/scene/notifier.ts:38` (`flush`)
- Severity low
- Scenario Queue two settled callbacks in one deferred edit. If the first throws, the second stays queued until a later notification, or indefinitely if nothing else changes. It should run after the same outer edit settles.
- Evidence Read-only Node probe using the notifier and emitter sources from main. The first callback threw, the second had run zero times at the end of the deferred call, and a later unrelated notification ran it.

Stopped after the requested single pass.
