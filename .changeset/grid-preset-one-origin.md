---
'@weasel-js/guides': patch
---

A grid preset with `bounds` draws its lines where it snaps, from one `origin` (world zero by default), rather than from the bounds' corner.

`createGridLayer` takes an `origin` option, a point its lattice passes through, for pairing a layer with a `gridSnapSource` by hand.

<!-- entry: fix api -->
