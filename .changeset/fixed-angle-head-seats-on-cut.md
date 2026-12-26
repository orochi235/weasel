---
'@weasel-js/stroke': major
'@weasel-js/svg': major
---

A start or end head with a fixed `orient` and an inset keeps its back on the shaft's cut, turned about it, on the canvas, in picks, and in SVG and PDF export

Its anchor is now `cut + inset × (cos orient, sin orient)`, so the tip moves off the line's end where the fixed angle differs from the line's. A document drawn with such a head shows it in a new place. SVG writes one seated def per head whatever the shaft's direction: the `--a<deg>` def ids are gone, and `MarkerSite` gains an optional `cut`, where a seated head's back sits.

<!-- entry: breaking fix visual -->
