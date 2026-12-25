---
'@weasel-js/labkit': patch
---

`useHashLink` drops a waiting write once the URL it was made for has gone, so it never overwrites a fragment just entered or lands on the page a router moved to

<!-- entry: fix -->
