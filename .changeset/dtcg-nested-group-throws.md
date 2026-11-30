---
'@weasel-js/theme': patch
---

`fromDtcg` throws naming a nested group or any other entry that is not a token, instead of silently dropping its tokens.

Tokens sit directly under their type group (`color.gray-100`); a nested group such as `color.gray.100` is refused.

<!-- entry: fix data -->
