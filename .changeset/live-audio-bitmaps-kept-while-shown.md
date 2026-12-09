---
"@weasel-js/diagram": patch
---

A disposed live audio runner keeps open the preview bitmaps a render may still show, and closes them once its consumer detaches.

<!-- entry: fix -->
