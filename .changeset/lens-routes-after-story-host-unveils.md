---
'@weasel-js/labkit': patch
---

A still lab lens over a story that was loading shows that story once it loads

A workshop's story host can hold `data-pending` above the lab itself, where the lens never noticed it clear. The lens now hears it anywhere in the document, routes each still lens again to the region now under its reticle, and updates the label it shows.

<!-- entry: fix -->
