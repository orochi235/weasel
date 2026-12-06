---
'@weasel-js/react': patch
---

`useWindowEvent` hands an event only to the handler committed for its type and options: in the commit that disables it or changes its event type, the listener it is replacing calls nothing.

<!-- entry: fix -->
