---
'@weasel-js/guides': minor
---

A guide dragged past the canvas's right or bottom edge is no longer removed as if dropped on a ruler: the ruler strips end where the canvas does.

`rulerPartAt` takes the canvas's `{ width, height }` as an optional fourth argument; given it, a point past either edge is on no ruler.

<!-- entry: fix api -->
