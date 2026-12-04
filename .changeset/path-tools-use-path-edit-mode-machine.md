---
'@weasel-js/path-tools': major
---

`usePathEditMode` takes the scene and runs path edit on a mode machine, so a path-edit session undoes as one step.

It returns the `machine` beside `modes` and `pathEdit`. The `exitMode` option is gone, since the machine leaves to normal mode; `journalSoftModes` passes through to the machine.

```ts
// before
const { modes, pathEdit } = usePathEditMode({ id });
// after
const { modes, pathEdit } = usePathEditMode(scene, { id });
```

<!-- entry: breaking api -->
