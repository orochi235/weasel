---
'@weasel-js/ui': patch
'@weasel-js/menu': minor
'@weasel-js/hud': patch
---

A menu stays open through a page resize while one of its fields is being edited, such as an on-screen keyboard opening.

`attachMenuDismiss` takes `keepOnResize`, read at each resize, and the HUD's menu widget answers it with its new optional `editing()`.

<!-- entry: fix api -->
