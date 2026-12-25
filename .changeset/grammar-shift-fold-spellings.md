---
"@weasel-js/gestures": major
---

`collapseShiftPairs` folds a Shift pair however its two routes spell the same input: a key alias or letter case, phases in another order, or a reordered MIME list.

`foldKeyRoute` now names a key by the one name a route writes for it, so `keyDown(Esc)` folds to `Escape`, as describeRoute and devtools' route strip show it. Code comparing its `arg` to `'Esc'` compares to `'Escape'`:

```ts
foldKeyRoute(parseRoute('[*:*] keyDown(Esc)')).arg; // 'Escape' (was 'Esc')
```

<!-- entry: breaking fix -->
