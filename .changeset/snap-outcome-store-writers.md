---
'@weasel-js/core': major
'@weasel-js/kernel3d': patch
'@weasel-js/guides': patch
---

`SnapOutcomeStore` takes one outcome per writer: `store.writer()` replaces `set` and `setHeld`

A writer's `write(marks, held)` sets both in one notification, and its `end()` uncovers the writer beneath, so a point placed while a cursor's trail is live leaves the trail's marks and hold in place.

```ts
// before
store.set(marks);
store.setHeld(true);
store.set([]); store.setHeld(false);
// after
const out = store.writer();
out.write(marks, true);
out.end();
```

<!-- entry: breaking fix -->
