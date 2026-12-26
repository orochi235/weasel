---
'@weasel-js/lottie': patch
---

A copy of an animated node moves with it in a Lottie export

A track naming a node moved only the first layer written under that id, so a copy of the node, which now carries an
id of its own and names the node it repeats, did not move. Each copy's layer now takes the tracks of the node it
repeats.

<!-- entry: fix data -->
