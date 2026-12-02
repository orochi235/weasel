---
'@weasel-js/storage': patch
---

`onLeave` called twice with the same function runs it for each registration on `pagehide`, and stopping one leaves the other listening.

<!-- entry: fix -->
