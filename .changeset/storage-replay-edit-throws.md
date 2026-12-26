---
'@weasel-js/storage': patch
---

A record edit that throws when a late first read makes it again is reported and skipped, and the cache still opens.

The record keeps what storage held, with the other writes made to it.

<!-- entry: fix -->
