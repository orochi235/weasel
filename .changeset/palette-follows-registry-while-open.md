---
'@weasel-js/ui': patch
---

An open `CommandPalette` follows its registry: actions registered after it opened, including by the same mount, appear, and an unregistered one drops out rather than closing the palette without running.

<!-- entry: fix behavior -->
