---
'@weasel-js/labkit': patch
---

Releasing a `trialHistoryOf` subscription twice no longer stops it stamping edits while another subscriber remains, so its steps keep ordering against marks made in the same millisecond.

<!-- entry: fix -->
