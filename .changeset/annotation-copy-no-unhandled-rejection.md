---
'@weasel-js/labkit': patch
---

Copying an export whose capture fails, in a browser that refuses the clipboard write, reports the capture's failure without also leaving an unhandled promise rejection.

<!-- entry: fix -->
