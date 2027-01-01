---
"@weasel-js/prefs": patch
"@weasel-js/storage": minor
---

Preference Auto and pin requests made before the first storage read survive when the saved records arrive.

Owned record caches can now report pending first reads through `unread()`.

<!-- entry: fix api -->
