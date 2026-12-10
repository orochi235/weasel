# animator.engine_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: animator API, axes, codecs, completion bookkeeping, and engine context.

## Findings

1. **A loop can mistake an external child for a completed local animation.** The API passes its own table's completion watcher into the loop (`packages/animator/src/engine/animatorApi.ts:176`), which watches the factory's returned handle by numeric ID alone (`packages/animator/src/loop.ts:69`). A handle from another animator can have no matching local ID, in which case completion is reported immediately (`packages/animator/src/engine/completions.ts:20`). If the external child is still running at the next frame, the loop cancels it early. An ID collision can instead subscribe to an unrelated local animation. The same API explicitly accounts for animator-local IDs when canceling a handle directly (`animatorApi.ts:142`).
