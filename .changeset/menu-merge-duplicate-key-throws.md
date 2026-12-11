---
'@weasel-js/routing': patch
---

Two contributions to one menu that declare the same key now throw when the menus merge, naming both, rather than one row silently moving to a renamed key and reading and writing a different preference.

Give each contribution's rows keys of their own, or declare a shared row in one contribution only.

<!-- entry: fix behavior -->
