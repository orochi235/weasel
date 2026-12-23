# Review saturation for `routing.interactions.actions`

> Dealt by skulkr from a review of `routing.interactions.actions`: the findings below are those in this part's files.

Snapshot `0269be874a5adbbc9f6a3bd2b580f6a1dd1dea4f`. The tracked working tree was clean at the start of review. Scope is the 36 listed files in the working-tree [Skulkr partition](.skulkr/partition.json). Passes shared context.

| Pass | Focus | New | Distinct | No-new streak |
|---:|---|---:|---:|---:|
| 1 | Ongoing handle wrappers and object descriptor compatibility | 1 | 1 | 0 |
| 2 | UI ongoing ownership across registry changes | 1 | 2 | 0 |
| 3 | Operation replay, undo and selection restoration | 0 | 2 | 1 |
| 4 | Registration, dependency scopes, and preview cleanup | 0 | 2 | 2 |
| 5 | Binding overrides, shortcut display and tuning order | 0 | 2 | 3 |

Stopped after three consecutive passes with zero new defects.

### 2. A UI ongoing edit can keep writing to its former registry

[useOngoingAction.ts](packages/routing/src/interactions/actions/useOngoingAction.ts#L56) · Pass 2 · Medium · Source-traced

The hook updates the current control whenever it is active, before checking the registry that supplied it. Its cleanup tracks action ID changes, but a mounted control can receive another registry with the same action ID. Subsequent input and commit then update the old registry's still-open edit.

Source and tests were left untouched.
