---
'@weasel-js/react': patch
---

`relayRef` calls a component's `release` on React 18 too, when React detaches the ref by passing `null`, before writing `null` into the forwarded ref.

<!-- entry: fix -->
