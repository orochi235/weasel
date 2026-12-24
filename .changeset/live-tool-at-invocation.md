---
'@weasel-js/routing': major
'@weasel-js/core': major
---

A tool made active earlier in the same event is the one whose options an action runs with

A tool's step actions no longer read a `liveTool` param. `ToolsApi` and `ContributionsApi` have `routedNow()`, which answers `routed` as it is at the call, and a `ToolsApi` you build by hand needs one. `useToolOptionTunings` takes it in place of the id:

```ts
useToolOptionTunings(registry, tools.registry, tools.routedNow); // was tools.routed
```

`ActionTuning.enabled` is asked in place of an action's own `enabled`.

<!-- entry: breaking fix api -->
