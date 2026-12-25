---
"@weasel-js/diagram": major
---

`insertMark` refuses a sequence `create` placed below a step that already names its participant, and layout keeps that participant's head at the top.

A `create` mark below a message, note, or mark naming its participant used to hide the head while earlier messages still pointed at its column. Imported data holding one now draws the head at the top as though there were no creation; code that relied on `insertMark` accepting such a placement gets the data back unchanged.

```ts
insertMark(data, { kind: 'create', participant: 'b' }, at); // data, unchanged, when a step above `at` names 'b'
```

<!-- entry: breaking fix visual -->
