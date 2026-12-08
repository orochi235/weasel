---
'@weasel-js/stroke': minor
'@weasel-js/renderer': patch
---

An inner- or outer-aligned screen-width stroke on outlined text reaches as far along each glyph under a stretching view as a centered one does.

`strokeToPath` takes a `metric` option: the ribbon is built in that metric's space, as `tessellateStroke`'s `metric` builds it, while a trim and `vertexWidths` stay measured along the path as given.

<!-- entry: fix visual api -->
