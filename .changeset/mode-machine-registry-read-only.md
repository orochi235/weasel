---
'@weasel-js/modes': major
'@weasel-js/core': minor
'@weasel-js/routing': minor
'@weasel-js/ui': minor
'@weasel-js/path-tools': minor
---

A mode machine's `registry` has no `setMode`, so a mode changes only by entering or leaving it

Call the machine instead of its registry:

```ts
machine.registry.setMode('path-edit'); // before
machine.enterMode('path-edit', { targetId }); // after

machine.registry.setMode('normal'); // before
machine.leaveMode(); // after
```

A registry from `createModeRegistry` keeps `setMode`. Everything that only reads the active mode, `<SceneCanvas modes>`
and `ToolPalette`'s `modeRegistry` among them, now takes the new `ReadonlyModeRegistry`, which both fit.

<!-- entry: breaking api fix -->
