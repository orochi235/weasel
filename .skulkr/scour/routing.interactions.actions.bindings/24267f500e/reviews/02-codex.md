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

### 1. Wrapping a frozen ongoing handle can throw before its callbacks run

[handleWith.ts](packages/routing/src/interactions/actions/handleWith.ts#L13) · Pass 1 · Medium · Source-traced

The proxy wraps the original handle directly and substitutes a different function for its callbacks. A frozen handle with own callback properties makes those properties nonconfigurable and nonwritable, so reading a substituted callback violates the proxy get invariant and throws. Tuning and last-operation tracking both use this wrapper.
