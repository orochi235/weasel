---
'@weasel-js/core': major
---

A load with `unknownKeys: 'skip'` that lacks a children-derived container's `derivePose` keeps the container an envelope, so its children stay where the save put them, and saves the key back.

<!-- entry: fix data -->
