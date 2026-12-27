---
"@weasel-js/forge": patch
---

An isolated story and its trial settle on the same config and state when both change at once. Rebuild a frame served apart from its workshop: the two now speak protocol 2, whose `ToFrame` carries config, state, and globals in one `inputs` message, and whose `setState` names the input it follows.

<!-- entry: fix -->
