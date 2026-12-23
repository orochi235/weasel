---
'@weasel-js/modes': major
---

A mode's `entry.targets` typechecks only beside `trigger: 'double-click-target'`, the one trigger that reads it

```ts
entry: { shortcut: 'Enter', targets: ['group'] } // refused: nothing ever read the targets
entry: { shortcut: 'Enter', trigger: 'double-click-target', targets: ['group'] }
```

`ModeEntry` is now a union type, so an interface can no longer extend it.

<!-- entry: breaking fix -->
