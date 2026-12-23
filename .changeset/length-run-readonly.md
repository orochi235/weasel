---
"@weasel-js/geom": major
---

The fields of a `LengthRun` are read-only, so a length table's runs cannot be edited out from under its measured lengths.

Build a new table for a changed run instead of assigning to the old one's:

```ts
// before
table.runs[0].points = points;

// after
const next = lengthTable(table.runs.map((run, i) => (i === 0 ? { ...run, points } : run)), table.dim);
```

<!-- entry: breaking -->
