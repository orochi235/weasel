---
'@weasel-js/labkit': patch
---

`useHashLink` hands over a link whose state reads as `undefined`, so a lab that models an empty state that way can restore it from a link

<!-- entry: fix -->
