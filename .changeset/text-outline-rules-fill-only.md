---
'@weasel-js/text': patch
---

Outlined text's decoration rules take their run's fill alone, as the renderer draws them. A stroked run's underline exports unstroked, an unfilled run's not at all.

`TextClusterRule.stroke` is deprecated and never set.

<!-- entry: fix visual deprecates -->
