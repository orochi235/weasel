---
'@weasel-js/labkit': patch
---

A config change that both opens a trial clock again and redeclares its span no longer redeclares the outgoing clock, which could throw on a declaration the new one accepts, and stores where the new clock stands.

<!-- entry: fix -->
