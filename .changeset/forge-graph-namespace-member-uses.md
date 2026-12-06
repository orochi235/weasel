---
'@weasel-js/forge': patch
---

A component rendered as a member of a namespace import (`import * as Parts from './parts'` … `<Parts.Item />`) counts among its renderer's uses, from a component file or through a barrel.

<!-- entry: fix -->
