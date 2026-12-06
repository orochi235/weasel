---
'@weasel-js/storage': patch
---

The URL fragment adapter leaves its records alone when the fragment turns to another feature's JSON object, such as `{"page":2}`, rather than reporting every record deleted.

<!-- entry: fix -->
