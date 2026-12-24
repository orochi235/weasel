---
"@weasel-js/plot": minor
---

`binXySeries` takes an optional `reach`: places a series passes through, which widen a bin's least and greatest without being counted or averaged.

A bin holding only reach is returned with a `count` of 0 and the mean of its reach. Without `reach`, the result is unchanged.

```ts
binXySeries(values, slots, size, { values: crossings, slots: crossingSlots });
```

<!-- entry: api -->
