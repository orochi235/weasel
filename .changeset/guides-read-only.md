---
'@weasel-js/guides': major
---

A `Guide` and the lists `useGuides` takes and returns are read-only, so every change to a guide repaints

Editing a guide or the list in place no longer compiles. Hand the store a replacement, and sort a copy:

```ts
addGuide({ ...guide, offset: 40 }); // was: guide.offset = 40
const sorted = [...guides].sort((a, b) => a.offset - b.offset); // was: guides.sort(…)
```

A variable that holds `guides` or `getGuides()` is typed `readonly Guide[]`.

<!-- entry: breaking fix -->
