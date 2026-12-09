# Findings: animator.engine_1

No defects I would defend to a fixer. Checked and cleared:

- `codec.push` replacing the stored velocity before a first frame matches blits' `push`, which sets the velocity rather than adding to it (`node_modules/@msb235/blits/dist/types/voice.d.ts:550`).
- `codec.own` returns internal arrays by reference (`v.from`, `v.last`, `queued.to`), but no caller in `packages/animator/src` mutates them.
- `completions.fire` runs after `table.retire` has removed the row, so a re-watch from inside a listener fires at once instead of being cleared.
- A queued tween that is stopped stays in `queue` only until the next frame, and `cueQueued` skips it there.
- Path velocity is in voice time, the same as the tween motion blits reports.

## Files read
packages/animator/src/engine/animatorApi.ts
packages/animator/src/engine/axes.ts
packages/animator/src/engine/codec.ts
packages/animator/src/engine/codecVoice.ts
packages/animator/src/engine/completions.ts
packages/animator/src/engine/context.ts

<!-- done: 0 findings, files read: 6 -->
