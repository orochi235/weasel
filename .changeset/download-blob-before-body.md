---
'@weasel-js/storage': patch
---

`downloadBlob` works from a script that runs before the document has a body, and always revokes the object URL it makes, so a failed download no longer keeps its `Blob` alive for the life of the page.

<!-- entry: fix -->
