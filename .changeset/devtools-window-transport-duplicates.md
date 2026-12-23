---
'@weasel-js/devtools': patch
---

A listener subscribed twice to a devtools window transport is called once per message until both subscriptions end, as on the in-page transport.

<!-- entry: fix -->
