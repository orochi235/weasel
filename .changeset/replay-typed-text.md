---
'@weasel-js/replay': minor
---

An input recording keeps the text typed in the canvas's text editor, and a replay types it again

**A saved recording now holds what people type into labels.** Each change to an open edit is a `text` event with the whole
of what it holds, and the edit's commit or cancel is another. Code that switches over `RecordedEvent['type']` meets the new
type, `RecordedText`. Earlier versions of the package refuse a file holding one.

<!-- entry: rank=20 new api data -->
