# Weasel single-pass review of core.animation_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the six files assigned to `core.animation_2`.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Pose targets, transitions, reflow, and rewind | 1 |

## D1. An unrelated glide can prevent a canceled glide from restarting

- Where `packages/core/src/animation/reflow.ts:155` (`onCourse`)
- Severity low
- Scenario Two reflow transitions share an animator and glide nodes with the same ID using a custom interpolation without pose axes. Cancel the first glide's animation while the second keeps running, then request the first glide's same destination again. The shared key still looks active, so the first transition skips the request and the node stays short of its slot. It should restart its own glide.
- Evidence Static trace through the key-based check and the early return at line 199. The fallback animation in `reflowGlide.ts` deliberately allows another transition to animate under the same key. No runtime probe.

Stopped after the requested single pass.
