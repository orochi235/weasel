---
"@weasel-js/core": major
---

A view marker whose source view cannot be moved no longer grabs presses, so they reach whatever is beneath it

`ViewMarkerHost` has a new required member, `canSetAim(id)`, saying whether a write to that view's aim goes anywhere. A host written by hand adds it; one with no views answers `false`:

```ts
const host: ViewMarkerHost = { aimOf: () => null, setAim: () => false, canSetAim: () => false };
```

A source view controlled with no `onViewChange`, or holding an aim with no `onAimChange`, answers `false`, and its marker is not interactive.

<!-- entry: fix breaking api -->
