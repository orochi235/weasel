---
'@weasel-js/core': patch
---

A partial entry in `<SceneCanvas actions>` merged onto an action from an outer scope follows that action when the outer scope registers it again, instead of keeping the old one's invoker.

<!-- entry: fix -->
