---
'@weasel-js/forge': patch
---

Forge's component graph links a story whose component is exported as a const alias, `export const Primary = Button`, to the same component as code that imports `Button`.

<!-- entry: fix -->
