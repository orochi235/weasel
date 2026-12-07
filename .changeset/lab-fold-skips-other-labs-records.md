---
'@weasel-js/labkit': patch
---

Opening a lab whose storage key holds a colon or a percent sign no longer folds in, and deletes, another lab's trial or layout whose stored key happens to match one of its old keys.

<!-- entry: fix -->
