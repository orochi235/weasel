---
'@weasel-js/core': minor
'@weasel-js/editing': minor
---

A masked selection outline can show through what covers it: `outline: { follow: 'shape', mask: { hidden: 0.35 } }` draws the covered part at that opacity instead of hiding it.

`mask: true` still hides the covered part. Use `hidden` when the nodes in front are translucent, such as raised cells in a 3D treemap, so a selection behind them still reads.

<!-- entry: rank=20 new api -->
