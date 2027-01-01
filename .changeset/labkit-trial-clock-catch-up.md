---
'@weasel-js/labkit': minor
---

A trial clock's mix steps a subject through each frame it was not read in, so what it shows does not depend on when it was first read.

Set `catchUp: 'exact'` on the clock's declaration to take the whole gap in one step instead.

<!-- entry: behavior -->
