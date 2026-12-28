---
"@weasel-js/icons-plugin": patch
---

An `icon()` call from an external `icons.gen` module no longer takes the namespace of a local file of that name.

It stays a call, with a warning, unless the external names a file on disk.

<!-- entry: fix -->
