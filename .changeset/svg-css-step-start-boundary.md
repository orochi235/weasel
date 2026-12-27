---
'@weasel-js/svg': patch
---

An imported CSS animation with an easing that jumps at its start, such as `step-start`, has jumped at the instant it starts. So has a paused one, and through a delay it fills backwards it still shows its first keyframe.

<!-- entry: fix visual -->
