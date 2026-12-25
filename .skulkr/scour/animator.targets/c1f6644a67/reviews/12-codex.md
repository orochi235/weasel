# animator_3 single-pass review

Reviewed the seven files in the Skulkr manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Target lifecycle, row ownership, trim overrides, and React clock attachment | 1 |

## ANIMT-01 · P2 · A callback can free an animated row twice during removal

At `packages/animator/src/targetTable.ts:255`, `remove` stops the row's target while the row is still marked as taken. Stopping a running row tween can commit its current value and synchronously call the table's public `set` notification. If the callback removes that same row, the inner removal passes the row check, and animation retirement already guards against retiring the same tween again. The inner and outer removals both return the index to the free list. Two later additions can then receive the same index and overwrite one another. Row removal should prevent a reentrant removal from freeing the same index again.

Evidence is from static inspection of the target stop, tween cancellation, commit callback, and row free list. No tests ran. Stopped after the requested single pass.
