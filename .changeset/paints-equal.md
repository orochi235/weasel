---
"@weasel-js/paint": minor
---

`paintsEqual(a, b)` says whether two paints paint the same, reading the defaults a paint may leave out.

A missing `kind` is solid, a missing `opacity` is 1, and a solid color's own alpha folds into its opacity, so
`{ color: '#ff0000' }` and `{ kind: 'solid', color: '#FF0000FF', opacity: 1 }` are one paint. Other kinds compare field
by field with `opacity` defaulted; `null` and `undefined` are both no paint.

<!-- entry: new api -->
