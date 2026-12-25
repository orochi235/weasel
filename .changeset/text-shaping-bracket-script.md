---
'@weasel-js/text-shaping': patch
---

Digits and punctuation after a closing bracket keep the language forms of the script the bracket opened in: in `متن (ABC) 123` with Urdu selected, the `123` takes the face's Urdu digits as it does in `متن 123`.

<!-- entry: fix visual -->
