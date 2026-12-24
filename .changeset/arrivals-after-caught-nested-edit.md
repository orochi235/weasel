---
"@weasel-js/core": patch
---

An arrival handler hears an edit as it landed after a nested batch or untracked edit inside it throws and is caught: arrivals that edit took out are back in their order, and a container it added and discarded lends its pose to no later container of the same id.

<!-- entry: fix -->
