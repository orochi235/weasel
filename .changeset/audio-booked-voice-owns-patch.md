---
'@weasel-js/audio': patch
---

A note, noise or stream booked ahead plays the options it was called with, so reusing and editing that object for the next call no longer changes it or makes it throw at its start.

<!-- entry: fix -->
