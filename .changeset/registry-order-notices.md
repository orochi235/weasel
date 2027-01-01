---
"@weasel-js/registry": minor
"@weasel-js/prefs": patch
"@weasel-js/storage": patch
---

Preference file subscribers hear changes in the order the adapter observes them, even when a listener reads the file again.

Registry's `inOrder` helper queues nested deliveries and counts the notices raised and delivered.

<!-- entry: fix api -->
