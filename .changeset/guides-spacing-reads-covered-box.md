---
'@weasel-js/guides': major
---

Equal spacing and the page's alignment lines read a turned or flipped box as the box it covers, as alignment does

`measureGaps`, `matchSpacing` (its box and targets), the spacing snap source (its moving box and its targets) and `deriveAlignmentGuides`' `page` read each box through `axisAlignedBounds`: a turned or transformed box as its axis-aligned extent, a box with a negative width or height made positive. For a resize, `matchSpacing`'s `'min'`/`'max'` name the lower and upper side of the box it covers, so a caller resizing a flipped box maps the side it drags to that one.

<!-- entry: breaking fix -->
