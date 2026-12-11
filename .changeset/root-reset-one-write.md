---
'@weasel-js/labkit': patch
---

Resetting a whole `ControlPanel`, as `source.reset([''])` does, is one `setConfig` write of the whole config at `''`, so it is one undo step.

`configValueAt`, `hasConfigPath`, `withConfigValueAt`, and `schemaNodeAt` take `''` as the whole config, so a `setConfig` built on `withConfigValueAt` handles the write unchanged.

<!-- entry: fix behavior -->
