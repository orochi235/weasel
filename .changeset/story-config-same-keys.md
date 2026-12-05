---
'@weasel-js/forge': patch
---

A story's config with forge's keys stripped counts as unchanged only when it holds the same own keys with the same values by `Object.is`: a NaN arg no longer re-renders an in-document story without end, and a key set change or a 0 turned -0 reaches the story.

<!-- entry: fix -->
