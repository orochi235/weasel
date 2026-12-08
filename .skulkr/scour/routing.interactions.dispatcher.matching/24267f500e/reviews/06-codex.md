# Review saturation for `routing.interactions.dispatcher`

> Dealt by skulkr from a review of `routing.interactions.dispatcher`: the findings below are those in this part's files.

Snapshot `568f19b0a5d77f44573db285ca105b338fe55d3f`. The tracked working tree was clean at the start of review. Scope is the 44 listed files in the working-tree [Skulkr partition](.skulkr/partition.json). Passes shared context.

| Pass | Focus | New | Distinct | No-new streak |
|---:|---|---:|---:|---:|
| 1 | UI ongoing replacement and callback reentry | 1 | 1 | 0 |
| 2 | Drop preview identity and per-view dispatch | 1 | 2 | 0 |
| 3 | Pointer sessions, deferred gesture activation and handoff | 0 | 2 | 1 |
| 4 | Keyboard leases, modifier releases, pinch and wheel channels | 0 | 2 | 2 |
| 5 | Binding ranking, diagnostics and scope wiring | 0 | 2 | 3 |

Stopped after three consecutive passes with zero new defects.

### 1. Auto-committing a UI edit can leave two handles for one action

[uiOngoing.ts](packages/routing/src/interactions/dispatcher/uiOngoing.ts#L84) · Pass 1 · Medium · Source-traced

begin removes and commits the prior handle. Its onEnd can synchronously begin the same action, installing another handle. The outer begin then installs its own and overwrites the per-action entry. Further begins commit only the recorded handle, leaving the reentrant one in flight.
