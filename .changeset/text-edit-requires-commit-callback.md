---
'@weasel-js/text-dom': major
---

`UseTextEditOptions` now requires a callback to save committed text.

Pass `setText` to save plain text or `onChange` to save the whole edit in one call. If you pass both, the editor calls only `onChange`. The two halves of the options are exported as `TextEditOptionsBase` and `TextEditWriters`.

<!-- entry: fix breaking -->
