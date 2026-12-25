---
'@weasel-js/guides': major
---

Equal spacing marks only gaps of the size snapped to, not every gap within 0.001 world units of it

`matchSpacing`, `equalGaps` and the spacing snap source compare gap sizes with the tolerance `measureGaps` tells gaps apart by. Code that relied on gaps up to 0.001 apart counting as equal gets only the gaps that are.

<!-- entry: breaking fix -->
