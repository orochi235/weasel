---
'@weasel-js/lottie': patch
'@weasel-js/svg': patch
---

The animated SVG and Lottie writers cut a track that runs past the end of its clip where the clip cuts it, as `sampleTrack` shows it there.

<!-- entry: fix -->
