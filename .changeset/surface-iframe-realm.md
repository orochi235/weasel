---
'@weasel-js/labkit': patch
---

Surface tiles rendered into a same-origin iframe are cut by their clipping ancestors as tiles in the page are: through shadow roots and to each ancestor's padding box.

<!-- entry: fix -->
