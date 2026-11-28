---
'@weasel-js/labkit': patch
---

A Live lens over an isolated story, one rendered in a same-origin frame, shows the story under its reticle rather than an empty frame.

The lens copies the frame's whole document into a frame of its own that runs no script, so the story's stylesheets apply to the copy as they do to the story.

<!-- entry: fix -->
