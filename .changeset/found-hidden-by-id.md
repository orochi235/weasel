---
"@weasel-js/core": major
"@weasel-js/path-tools": patch
---

A path effect's `foundHidden` names the sources it found hidden by node id, not by position.

A retarget of `dependsOn` no longer writes the effect's data, so undoing one leaves the record as it was, whichever history undoes it. Saved scenes and SVGs that hold positions still open. Code that reads or writes the field itself goes through ids:

```ts
// before
{ kind: 'tween', steps: 3, hideSources: true, foundHidden: [1] }
// after
{ kind: 'tween', steps: 3, hideSources: true, foundHidden: [b] }
```

`foundHiddenIn(effect, sources)` reads either form as ids, and `withFoundHidden(effect, ids)` writes the record.

<!-- entry: breaking api data fix -->
