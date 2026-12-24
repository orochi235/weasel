---
'@weasel-js/labkit': patch
---

A lab panel's headings fold apart when a config key or a section label holds a `#`.

In `collapsed` and `onCollapse`, a `#` in a path or a label is now written `%23` and a `%` is written `%25`, so a remembered fold under such a name starts afresh. Every other key is unchanged.

<!-- entry: fix data -->
