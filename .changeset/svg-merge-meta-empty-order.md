---
'@weasel-js/svg': major
---

Merging namespace metadata keeps an empty element order

A namespace bucket whose `content` is an empty list writes none of its elements, but `mergeMeta` dropped the empty
list, so export options merged over it brought every stored element back. An empty order either side states now
survives the merge, as does a later bucket's under an order spanning prefixes.

<!-- entry: fix data -->
