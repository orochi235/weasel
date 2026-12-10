---
'@weasel-js/geom': patch
---

`intersectFlats` reports no intersection for flats farther apart than a very small tolerance, where the squared gap used to round to zero.

<!-- entry: fix -->
