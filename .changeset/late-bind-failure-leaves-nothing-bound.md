---
'@weasel-js/labkit': patch
---

When a lab read late cannot write a trial built meanwhile, because its instrument's `serialize` throws, the store is left unbound, so a later edit no longer calls that serializer, even after the lab closes.

<!-- entry: fix -->
