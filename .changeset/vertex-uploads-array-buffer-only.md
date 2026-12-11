---
'@weasel-js/renderer': patch
---

`createUploadTracker` from `@weasel-js/renderer/testing/vertexUploads` reports only uploads to `ARRAY_BUFFER`, so a float upload to another buffer target no longer shows up as vertex data or throws.

<!-- entry: fix -->
