---
"@weasel-js/prefs": patch
"@weasel-js/prefs-kernel": patch
---

Encoded number preferences preserve infinity strings as strings and use a separate marker for numeric infinities.

Previously saved infinity strings on encoded leaves read as strings. Plain number preferences keep their existing format.

<!-- entry: fix data -->
