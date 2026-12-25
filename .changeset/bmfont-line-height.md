---
"@weasel-js/font": major
---

Registering an atlas whose `common.lineHeight` is missing or not a number throws, naming the field.

An atlas JSON that left `common.lineHeight` out, or wrote it as a string such as `"38"`, registered before and now throws: write it as a number.

<!-- entry: breaking fix -->
