---
'@weasel-js/plot': patch
---

A git graph cherry-pick keeps naming its commit when an edit elsewhere renumbers the commits given no id, or moves the pick ahead of its commit.

`setGitCommand` and a changed commit id now carry every affected pick along.

<!-- entry: fix -->
