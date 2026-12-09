---
'@weasel-js/geom': patch
---

`bendAlongPath`'s `fit: 'natural'` is documented as wrapping a shape longer than a closed spine round it again, as it does; only past an open spine's end does the shape run on straight.

<!-- entry: fix -->
