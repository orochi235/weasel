---
'@weasel-js/quantity': patch
---

An `instant` field refuses a UTC offset that does not exist, such as `+01:60` or `+24:00`.

<!-- entry: fix -->
