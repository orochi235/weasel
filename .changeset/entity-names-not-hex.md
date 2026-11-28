---
'@weasel-js/diagram-formats': patch
---

DOT and Mermaid labels keep an unknown reference such as `&xa;` or `&xcafe;` as written instead of reading it as a hex character code.

Only `&#x…;` is a hex reference, and Mermaid's `#…;` spelling takes decimal numbers and names.

<!-- entry: fix data -->
