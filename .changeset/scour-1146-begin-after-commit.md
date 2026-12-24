---
'@weasel-js/routing': major
'@weasel-js/core': minor
---

A second `begin` of an action starts what the first edit's commit left: the action live then, with its current deps.

`Dispatcher.beginUiOngoing`'s `admit` callback now answers `{ action, deps }` to start, or `null` to start nothing, in place of a boolean. The answer is typed `UiOngoingStart`.

```ts
// before
dispatcher.beginUiOngoing(id, deps, params, action, () => mayRun(action));
// after
dispatcher.beginUiOngoing(id, deps, params, action, () => (mayRun(action) ? { action, deps: depsNow(action) } : null));
```

<!-- entry: breaking fix api -->
