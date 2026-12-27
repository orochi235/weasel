---
"@weasel-js/diagram": patch
---

A sequence diagram draws ids that spell another part's id, such as a message `m1/text` beside `m1`.

The scene id of a part whose participant, step, or box id holds `/` or `%` now escapes them (`seq/msg:m1%2Ftext`). Other part ids are unchanged. A saved scene's parts take the new ids at the sequence's next edit.

<!-- entry: fix data -->
