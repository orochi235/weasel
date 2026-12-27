---
'@weasel-js/forge': patch
---

The component graph links a component to each one it reaches through a namespace or a compound component. That covers a destructured namespace, one a barrel re-exports, a local alias such as `const UI = Parts`, and members such as `Tabs.Panel`.

<!-- entry: fix -->
