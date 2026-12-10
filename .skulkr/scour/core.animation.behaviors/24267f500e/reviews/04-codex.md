# core.animation_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: momentum and boundary handling, animation targets, departure ghosts, motion defaults, and path motion.

## Findings

1. **An active data target is still returned after its node is removed.** The target lookup promises undefined for a missing node, but returns an active cached target before testing for node existence (`packages/core/src/animation/dataTarget.ts:73`, `:89`). During that interval a caller can resolve a target for the removed node even though the target's setter has no node to update and its getter falls back to the last stored value (`:102`).
