---
"@weasel-js/core": major
---

Inside `scene.batch`, stepping a stack or a journal throws: `undo`, `redo`, `jumpToHistoryIndex`, `history.goto`, `history.beginJournal` and `resumeJournal`, and a journal's `undo`, `redo`, `beginJournal`, `resumeJournal`, `suspend`, `commit` and `cancel`.

Before, a journal opened partway through a batch took the whole batch's entry, so cancelling it also undid edits made before it opened, and a cancel inside a batch left the batch recording a change the document no longer held. Make these calls outside the batch:

```ts
const journal = scene.history.beginJournal({ label: 'Edit text' }); // not inside scene.batch
scene.batch('Type', () => { /* edits land in the journal */ });
journal.commit();
```

<!-- entry: breaking fix -->
