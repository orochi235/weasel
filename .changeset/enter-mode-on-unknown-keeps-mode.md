---
'@weasel-js/modes': patch
---

`enterModeOn` with an unknown mode id throws before leaving the open mode, whose target and journal stay as they were. `canEnterModeOn` throws on an unknown id too, and answers false from normal to normal.

<!-- entry: fix -->
