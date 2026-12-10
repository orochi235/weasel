---
'@weasel-js/labkit': patch
---

A job whose `begin` the trial's state setter never applies, such as when the trial record is gone, ends with status `'error'` instead of staying `'running'` forever.

<!-- entry: fix -->
