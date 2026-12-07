---
'@weasel-js/routing': patch
---

After a window blur ends a Safari trackpad pinch mid-gesture, the ctrl-wheel copies Safari still sends while that gesture runs no longer run a ctrl-wheel binding; once its gesture events stop, ctrl-wheel zooms again even if no `gestureend` arrives.

<!-- entry: fix -->
