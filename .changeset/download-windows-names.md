---
'@weasel-js/storage': patch
---

`downloadBlob` changes a name Windows would refuse or rename: `CON.json` saves as `CON-.json`, and a dot or space at the end becomes `-`.

<!-- entry: fix -->
