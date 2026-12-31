---
"@weasel-js/core": major
---

`scene.whenLanded({ commit, revert })` runs work once the open batch lands, or once it is taken back.

```ts
scene.batch('Import', () => {
  addRows(scene, rows);
  scene.whenLanded({ commit: () => index.add(rows), revert: () => index.forget(rows) });
});
```

`commit` waits for the outermost edit, after its undo entry is recorded and before subscribers are notified; outside any edit it runs at once. `revert` runs when the batch it was registered in, or any around it, throws. A later undo calls neither. `Scene` gains `whenLanded` as a required member, so an object built by hand to stand for one needs the method.

<!-- entry: breaking api new -->
