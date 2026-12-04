---
'@weasel-js/editor': minor
---

`useMachineFontOutlines({ enabled, onRefused })` draws the machine's fonts from their real outlines while `enabled` is true.

Bind `enabled` to a preference: switching it on asks the browser's local-font permission, and `onRefused` is called
when the user says no, so the preference can go back off. A switch turned off before the outlines finish loading
leaves them off.

<!-- entry: api new -->
