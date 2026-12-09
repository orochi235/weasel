---
'@weasel-js/kernel3d': patch
---

A 3D move or nudge made while the camera cannot cast rays leaves the node where it is, even while another node shows a preview, rather than moving it through an earlier gesture's camera.

<!-- entry: fix -->
