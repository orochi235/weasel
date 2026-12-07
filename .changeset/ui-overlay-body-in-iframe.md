---
'@weasel-js/ui': patch
---

An overlay given `portalContainer={null}` inside a same-origin iframe portals to the iframe's body, where its trigger is, rather than the outer page's.

<!-- entry: fix -->
