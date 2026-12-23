---
'@weasel-js/svg': major
---

An animated `stdDeviation`, `baseFrequency`, `radius`, or `kernelUnitLength` is read as an `[x, y]` pair, so a blur can animate each axis apart.

The keys of such a track now hold a list of two numbers whatever the document writes, one number standing for both axes. A `stdDeviation` track held a plain number, and the others held strings that only stepped.

```ts
// before: <animate attributeName="stdDeviation" values="2;4"/>
track.keys.map((k) => k.value); // [2, 4]
// after
track.keys.map((k) => k.value); // [[2, 2], [4, 4]]
```

<!-- entry: breaking new -->
