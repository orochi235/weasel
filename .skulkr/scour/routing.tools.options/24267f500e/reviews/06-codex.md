# Review saturation for `routing.tools`

> Dealt by skulkr from a review of `routing.tools`: the findings below are those in this part's files.

Snapshot `568f19b0a5d77f44573db285ca105b338fe55d3f`. The tracked working tree was clean at the start of review. Scope is the 25 listed files in the working-tree [Skulkr partition](.skulkr/partition.json). Passes shared context.

| Pass | Focus | New | Distinct | No-new streak |
|---:|---|---:|---:|---:|
| 1 | Tool option arithmetic at large magnitudes | 1 | 1 | 0 |
| 2 | Mode registry detachment and restoration | 1 | 2 | 0 |
| 3 | Tool lifecycle and scope publishing | 0 | 2 | 1 |
| 4 | Binding grammar, conflict reflection and tool shortcuts | 0 | 2 | 2 |
| 5 | Option storage, sharing, preferences and tuning | 0 | 2 | 3 |

Stopped after three consecutive passes with zero new defects.

### 1. Tool option stepping can jump several grid points

[toolOptions.ts](packages/routing/src/tools/toolOptions.ts#L226) · Pass 1 · Low · Source-traced

The step is snapped to the leaf grid and then rounded to twelve significant digits. The final guard checks direction and bounds only. With a unit grid, a current value of 1000000000005 and a step of one can land at 1000000000010 instead of 1000000000006.

### 2. Removing the mode registry leaves its default tool active

[useModeDefaultTool.ts](packages/routing/src/tools/useModeDefaultTool.ts#L32) · Pass 2 · Low · Source-traced

The hook saves the pre-mode tool on entry, but replacing the registry with undefined only unsubscribes. The effect exits without restoring the prior tool or clearing the saved mode, so the detached mode's default remains active and a later registry can reuse stale entry state.

Source and tests were left untouched.
