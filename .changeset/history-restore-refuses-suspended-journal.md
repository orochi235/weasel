---
'@weasel-js/history': major
'@weasel-js/core': major
---

`History.restore` and `scene.restoreHistory` throw while a journal opened on the history is suspended, as they already did for an active one

A suspended journal's edits are already in any snapshot saved while it was open, so keeping it over the restored stacks recorded them twice. Commit or cancel it before restoring:

```ts
history.resumeJournal(journal);
journal.cancel(); // or commit()
history.restore(saved);
```

<!-- entry: breaking fix -->
