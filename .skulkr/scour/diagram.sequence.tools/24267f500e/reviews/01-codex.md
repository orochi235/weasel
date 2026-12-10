# diagram.sequence_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered row layout, sequence parts and selection, deletion dispatch, text editing, and authoring tools.

## Later fragment labels can extend beyond their frame

Low severity. Confirmed by source inspection in `packages/diagram/src/sequence/rows.ts:211`. The fragment's minimum width includes its tab and first section label. It centers each subsequent label in the resulting width at line 222. An alt fragment with short contents and a long second guard can therefore draw the guard outside both sides of the fragment, where it can collide with neighboring diagram content or extend outside the reported bounds. The frame width needs to accommodate later guards as well.
