---
'@weasel-js/font': patch
---

Text laid out in a stand-in family is laid out again as soon as an eager `registerFont` for its own family starts loading, as it is for a lazy one.

<!-- entry: fix -->
