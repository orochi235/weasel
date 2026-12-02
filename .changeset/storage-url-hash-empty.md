---
'@weasel-js/storage': patch
---

Deleting the last record `urlHashAdapter` holds removes the fragment from the URL, rather than leaving an empty one in the link.

<!-- entry: fix -->
