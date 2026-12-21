---
'@weasel-js/editing': patch
---

Two `snapToContainer` behaviors on one binding each commit only the container they snapped to, so an instant one is no longer overridden by a dwelling one whose timer has not run out

<!-- entry: fix -->
