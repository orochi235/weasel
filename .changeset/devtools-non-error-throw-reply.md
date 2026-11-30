---
'@weasel-js/devtools': patch
---

A devtools request whose handler throws something other than an `Error` gets an error reply naming what was thrown, instead of never being answered.

<!-- entry: fix -->
