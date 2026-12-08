---
'@weasel-js/labkit': patch
---

`prefsFromConfig` leaves an encoded setting out of an exported group's default, so the setting reads as its own default when the group is read back.

<!-- entry: fix data -->
