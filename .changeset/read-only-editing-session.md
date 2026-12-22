---
'@weasel-js/core': minor
---

An editing session can be read-only: it selects and scrolls, and refuses every edit, undo and redo included.

```tsx
const session = useEditingSession(scene, { readOnly: true });
<SceneCanvas scene={session} features={[presets.view]} />
```

`createEditingSession(scene, { readOnly: true })` opens one outside React, and `session.setReadOnly(on)` turns a live
session. Named edits throw, `applyBatch` returns `false`, and every node reads as locked, so actions refuse as they
already do for a locked node. Another session over the same scene still edits it.

<!-- entry: rank=10 new api -->
