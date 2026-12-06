# Single review pass for `apps.draw.src.part2`

> Dealt by skulkr from a review of `apps.draw.src.part2`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 38 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Session migration, file operations, opacity editing, and recording lifecycle | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A failed session migration can erase the previous drawing's undo history

[openSession.ts](apps/draw/src/openSession.ts#L59) · Medium · Source-traced

When the localStorage drawing is newer and lacks an undo stack, migration deletes and flushes the IndexedDB undo stack before it attempts to save the incoming drawing. If the deletion succeeds but writing the replacement drawing fails, the previous IndexedDB scene can remain without its undo history. The subsequent session write can only restore records as they stood after the deletion. The same ordering can remove the previous filename if the incoming session lacks it.

No runtime tests were run.
