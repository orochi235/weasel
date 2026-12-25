---
'@weasel-js/ui': major
---

A `Sequence` grid (one given `across`) no longer accepts `caption` or `layout`, which it ignored

Nothing changes at runtime. Remove either prop from a `Sequence` that has `across`: a grid labels its rows and columns, and does not wrap or scroll as a strip.

```tsx
// before: caption and layout were silently dropped
<Sequence sweep={rows} across={cols} caption={false} layout="strip">{cell}</Sequence>
// after
<Sequence sweep={rows} across={cols}>{cell}</Sequence>
```

<!-- entry: fix breaking -->
