---
'@weasel-js/labkit': minor
---

A loupe over a mirrored canvas, or in a mirrored lab, shows the page the way round the page shows it

It drew the other way round where only one of the two was mirrored, so the eyedropper picked a color from the opposite
side of what the lens showed. `LensSourceRequest.slotScale` is now negative on a mirrored axis. A source of your own can
read that with the new `lensMirror` and `mirrorTransform`, and a `LensCapture` says the same in `mirrored`.

<!-- entry: fix api -->
