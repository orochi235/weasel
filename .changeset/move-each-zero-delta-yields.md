---
"@weasel-js/core": patch
---

In `moveEachOps`, a node two entries reach moves by the first entry that moves it; an entry with a zero delta no longer holds it in place.

<!-- entry: rank=-2 fix behavior -->
