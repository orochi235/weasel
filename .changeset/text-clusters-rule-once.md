---
'@weasel-js/text': patch
---

`textClusters` hands out each stretch of a decoration rule to one cluster only, so tracking that sets a letter back over the one before no longer draws part of an underline twice.

<!-- entry: fix visual -->
