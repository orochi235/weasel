---
'@weasel-js/ui': patch
---

A comma typed into a `TokenField` splits the text where it lands, and `maxLength` holds each token rather than the whole field

A comma typed mid-text ends a token there and keeps what follows; it replaces a selection; with Meta or Control it is left to the app. A single pasted token past `maxLength` stays whole in the field.

<!-- entry: fix behavior -->
