---
'@weasel-js/stroke': minor
'@weasel-js/renderer': patch
---

An aligned screen-width stroke on outlined text trims as far along each glyph under a stretching view as a centered one.

`strokeToPath` takes a `metric` option: the ribbon is built in that metric's space, as `tessellateStroke`'s `metric` builds it, while a trim and `vertexWidths` stay measured along the path as given.

<!-- entry: fix visual api -->
