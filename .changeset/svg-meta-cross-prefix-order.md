---
'@weasel-js/svg': patch
---

Metadata elements in different declared namespaces keep their document order through `parseSvg` and `serializeSvg`.

That holds at the root and on any element, and through `exportDocumentSvg`'s merge of `documentMeta`.

A bucket's `content` may now reference an element in another prefix's bucket as `prefix:local`; `parseSvg` puts such a list on the bucket of the first element it holds.

<!-- entry: fix data -->
