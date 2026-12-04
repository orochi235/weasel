---
'@weasel-js/routing': minor
'@weasel-js/core': minor
---

`createModeMachineShortcuts(machine, { target })` binds a mode machine's declared mode keys as a contribution.

It binds every key that leaves a mode, and each entry key on the target `target(id)` names: a node id, `null` to enter with no target, or `undefined` to let the key fall through. Entry keys work from normal mode only. Core re-exports it beside `createModeShortcutsContribution`.

<!-- entry: api -->
