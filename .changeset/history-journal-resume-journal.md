---
"@weasel-js/history": major
---

A `Journal` has `resumeJournal(journal)`, which resumes a suspended journal opened inside it, as `History.resumeJournal` does on a history.

`resumeJournal` is a required member of the `Journal` interface, so an object built by hand to satisfy `Journal` must now provide it; journals from `beginJournal` already do.

```ts
const inner = outer.beginJournal({ label: 'Edit' });
inner.suspend();
outer.resumeJournal(inner);
```

<!-- entry: breaking api -->
