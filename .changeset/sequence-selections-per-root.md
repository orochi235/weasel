---
"@weasel-js/diagram": minor
---

`sequenceSelectionsOf` reads a selection as one `SequenceSelection` for each sequence it reaches.

```ts
for (const { root, data, messages } of sequenceSelectionsOf(scene, selection.get())) { /* … */ }
```

`sequenceSelectionOf` still reads the first one alone.

<!-- entry: new api -->
