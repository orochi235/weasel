# Review saturation for `routing.interactions`

Snapshot `0269be874a5adbbc9f6a3bd2b580f6a1dd1dea4f`. The tracked working tree was clean at the start of review. Scope is the 14 listed files in the working-tree [Skulkr partition](.skulkr/partition.json). Passes shared context.

| Pass | Focus | New | Distinct | No-new streak |
|---:|---|---:|---:|---:|
| 1 | Threshold activation and synchronous cancellation | 1 | 1 | 0 |
| 2 | Carry surface transitions and cancellation | 1 | 2 | 0 |
| 3 | Sweep identity under changing item content | 1 | 3 | 0 |
| 4 | Pointer identity, capture and missed release recovery | 0 | 3 | 1 |
| 5 | Handle drag scroll compensation and click suppression | 0 | 3 | 2 |
| 6 | Keyboard matching, scratch state and hit-test helpers | 0 | 3 | 3 |

Stopped after three consecutive passes with zero new defects.

### 1. Threshold activation can deliver a move after cancellation

[thresholdDrag.ts](packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts#L77) · Pass 1 · Low · Source-traced

When the move first crosses the threshold, onStart can synchronously cancel the returned handle. The session tears down and calls onCancel, but the same move handler continues into onMove because it checks only whether the threshold was crossed.

### 2. A carry can enter another surface after it was canceled

[carry.ts](packages/routing/src/interactions/carry/carry.ts#L124) · Pass 2 · Low · Source-traced

While moving between two surfaces, the former surface's leave callback can cancel the carry. That tears down the session and calls onCancel before step resumes. Step still assigns the next surface and sends enter, and the source receives onMove afterward. The new surface never receives a matching leave.

### 3. Sweep skips a new logical item when a list recycles its DOM element

[sweep.ts](packages/routing/src/interactions/sweep/sweep.ts#L127) · Pass 3 · Low · Source-traced

The sweep enters an item only if both its DOM element and its key differ from the prior one. If a list reuses the same element for another key while scrolling, the sweep ignores the newly displayed item even though keyOf identifies it separately.

Source and tests were left untouched.
