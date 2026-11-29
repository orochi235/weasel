---
'@weasel-js/labkit': patch
---

Calls made one after another on one `useTransportControl` value build on each other: a second `toggle` undoes the first, and a direction set after a speed keeps that speed.

<!-- entry: fix -->
