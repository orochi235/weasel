---
'@weasel-js/replay': minor
---

A recording replays at the same places on its canvas when the canvas has moved within the window since it was recorded.

A `Recording` now carries `origin`, the canvas's top-left corner in client pixels at record time, and replay moves every pointer and wheel position by how far the canvas has moved since. A file saved without it replays at its recorded positions, as before.

<!-- entry: fix api data -->
